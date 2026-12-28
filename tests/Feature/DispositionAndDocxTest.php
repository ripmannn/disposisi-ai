<?php

use App\Enums\DispositionStage;
use App\Enums\DispositionStatus;
use App\Models\Disposition;
use App\Models\ForwardRosterEntry;
use App\Models\IncomingLetter;
use App\Models\User;
use App\Notifications\DispositionCompletedNotification;
use Database\Seeders\ForwardRosterSeeder;
use Database\Seeders\KetuaTeamSeeder;
use Database\Seeders\RbacSeeder;
use Database\Seeders\SystemSettingSeeder;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function (): void {
    Storage::fake('local');
    $this->seed([RbacSeeder::class, SystemSettingSeeder::class]);
});

/**
 * @return array{entry: ForwardRosterEntry, user: User}
 */
function rosterEntryFor(User $user, string $division, int $order): array
{
    $entry = ForwardRosterEntry::query()->create([
        'division_name' => $division,
        'sort_order' => $order,
        'is_active' => true,
    ]);
    $entry->members()->create([
        'user_id' => $user->id,
        'name' => $user->name,
        'sort_order' => 1,
    ]);

    return ['entry' => $entry, 'user' => $user];
}

test('kepala biro disposes, sekretaris forwards, then ketua tim completes', function () {
    $kepalaBiro = User::factory()->kepalaBiro()->create();
    $sekretaris = User::factory()->sekretaris()->create();
    $ketuaTim = User::factory()->ketuaTim()->create();
    ['entry' => $entry] = rosterEntryFor($ketuaTim, 'Tim Penguji', 1);

    $draftLetter = IncomingLetter::factory()->draft()->create(['created_by' => $sekretaris->id]);
    $finalLetter = IncomingLetter::factory()->create(['created_by' => $sekretaris->id]);

    // Draft letter cannot be dispositioned.
    $this->actingAs($kepalaBiro)->post('/dispositions', [
        'incoming_letter_id' => $draftLetter->id,
        'instruction' => 'Tindak lanjuti segera.',
        'forward_entry_ids' => [$entry->id],
    ])->assertSessionHasErrors('incoming_letter_id');

    // Kepala Biro records the disposal; recipients are NOT created yet.
    $this->actingAs($kepalaBiro)->post('/dispositions', [
        'incoming_letter_id' => $finalLetter->id,
        'instruction' => 'Siapkan bahan rapat untuk Sestama.',
        'actions' => [2, 10, 15, 18],
        'attachment_info' => '1 berkas',
        'forward_entry_ids' => [$entry->id],
    ])->assertRedirect();

    $disposition = Disposition::query()->firstOrFail();
    expect($disposition->actions)->toBe([2, 10, 15, 18])
        ->and($disposition->attachment_info)->toBe('1 berkas')
        ->and($disposition->forward_entry_ids)->toBe([$entry->id])
        ->and($disposition->stage)->toBe(DispositionStage::AwaitingSecretary)
        ->and($disposition->recipients()->count())->toBe(0);

    // Sekretaris forwards to the selected team, assigning the Ketua Tim.
    $this->actingAs($sekretaris)
        ->post(route('dispositions.transition', $disposition), ['action' => 'teruskan'])
        ->assertRedirect();

    $disposition->refresh();
    expect($disposition->stage)->toBe(DispositionStage::AwaitingTeam)
        ->and($disposition->recipients()->count())->toBe(1)
        ->and($disposition->recipients()->first()?->user_id)->toBe($ketuaTim->id)
        ->and($ketuaTim->fresh()->notifications()->count())->toBeGreaterThan(0);

    // Assigned Ketua Tim can view and complete the task.
    $this->actingAs($ketuaTim)->get(route('dispositions.show', $disposition))->assertOk();
    $this->actingAs($ketuaTim)->post(route('dispositions.transition', $disposition), [
        'action' => 'terima',
        'response_notes' => 'Bahan paparan telah dikirim ke Sestama.',
    ])->assertRedirect();

    $disposition->refresh();
    expect($disposition->status)->toBe(DispositionStatus::Completed)
        ->and($disposition->stage)->toBe(DispositionStage::Done)
        ->and($disposition->completed_at)->not->toBeNull();

    // Generate & verify real DOCX archive.
    $this->actingAs($sekretaris)
        ->postJson("/api/dispositions/{$disposition->id}/generate")
        ->assertOk()
        ->assertJson(['success' => true]);

    $disposition->refresh();
    Storage::disk('local')->assertExists((string) $disposition->document_path);

    $zip = new ZipArchive;
    $opened = $zip->open(Storage::disk('local')->path((string) $disposition->document_path));
    expect($opened)->toBeTrue();
    $xml = $zip->getFromName('word/document.xml');
    $zip->close();

    expect($xml)->toContain('LEMBAR DISPOSISI')
        ->toContain('Mohon dihadiri/diwakili')
        ->toContain('Siapkan bahan rapat untuk Sestama.')
        ->toContain('Tim Penguji')
        ->toContain($ketuaTim->name)
        ->toContain('EQ \o\ac(')
        ->toContain('①');

    $this->actingAs($sekretaris)->get("/api/dispositions/{$disposition->id}/download")->assertOk();
});

test('only the sekretaris can forward and only while awaiting the secretary', function () {
    $kepalaBiro = User::factory()->kepalaBiro()->create();
    $sekretaris = User::factory()->sekretaris()->create();
    $ketuaTim = User::factory()->ketuaTim()->create();
    ['entry' => $entry] = rosterEntryFor($ketuaTim, 'Tim A', 1);

    $letter = IncomingLetter::factory()->create(['created_by' => $kepalaBiro->id]);
    $disposition = Disposition::factory()->create([
        'incoming_letter_id' => $letter->id,
        'instruction' => 'Teruskan ke Tim A.',
        'forward_entry_ids' => [$entry->id],
        'created_by' => $kepalaBiro->id,
        'stage' => DispositionStage::AwaitingSecretary,
    ]);

    // Kepala Biro and Ketua Tim cannot forward.
    $this->actingAs($kepalaBiro)->post(route('dispositions.transition', $disposition), ['action' => 'teruskan'])->assertForbidden();
    $this->actingAs($ketuaTim)->post(route('dispositions.transition', $disposition), ['action' => 'teruskan'])->assertForbidden();

    // Sekretaris can forward once.
    $this->actingAs($sekretaris)->post(route('dispositions.transition', $disposition), ['action' => 'teruskan'])->assertRedirect();
    expect($disposition->fresh()?->stage)->toBe(DispositionStage::AwaitingTeam);

    // Once forwarded, it can no longer be forwarded again.
    $this->actingAs($sekretaris)->post(route('dispositions.transition', $disposition), ['action' => 'teruskan'])->assertForbidden();
});

test('forwarding a team without members is rejected', function () {
    $kepalaBiro = User::factory()->kepalaBiro()->create();
    $sekretaris = User::factory()->sekretaris()->create();

    $emptyEntry = ForwardRosterEntry::query()->create([
        'division_name' => 'Disiplin Pegawai',
        'sort_order' => 1,
        'is_active' => true,
    ]);

    $letter = IncomingLetter::factory()->create(['created_by' => $kepalaBiro->id]);
    $disposition = Disposition::factory()->create([
        'incoming_letter_id' => $letter->id,
        'instruction' => 'Teruskan.',
        'forward_entry_ids' => [$emptyEntry->id],
        'created_by' => $kepalaBiro->id,
        'stage' => DispositionStage::AwaitingSecretary,
    ]);

    $this->actingAs($sekretaris)
        ->post(route('dispositions.transition', $disposition), ['action' => 'teruskan'])
        ->assertSessionHasErrors('forward');

    expect($disposition->fresh()?->stage)->toBe(DispositionStage::AwaitingSecretary);
});

test('kepala biro and super admin can edit disposition while ketua tim cannot', function () {
    $superAdmin = User::factory()->superAdmin()->create();
    $kepalaBiro = User::factory()->kepalaBiro()->create();
    $ketuaTim = User::factory()->ketuaTim()->create();
    $ketuaTim2 = User::factory()->ketuaTim()->create();

    ['entry' => $entry1] = rosterEntryFor($ketuaTim, 'Divisi A', 1);
    ['entry' => $entry2] = rosterEntryFor($ketuaTim2, 'Divisi B', 2);

    $letter = IncomingLetter::factory()->create(['created_by' => $kepalaBiro->id]);
    $disposition = Disposition::factory()->create([
        'incoming_letter_id' => $letter->id,
        'instruction' => 'Instruksi awal',
        'actions' => [1],
        'forward_entry_ids' => [$entry1->id],
        'created_by' => $kepalaBiro->id,
        'stage' => DispositionStage::AwaitingTeam,
    ]);
    $disposition->recipients()->create(['user_id' => $ketuaTim->id, 'status' => DispositionStatus::Pending]);

    $this->actingAs($ketuaTim)->get(route('dispositions.edit', $disposition))->assertForbidden();

    $this->actingAs($ketuaTim)->put(route('dispositions.update', $disposition), [
        'incoming_letter_id' => $letter->id,
        'instruction' => 'Coba ubah',
        'status' => DispositionStatus::Pending->value,
        'forward_entry_ids' => [$entry1->id],
    ])->assertForbidden();

    // Kepala Biro can edit.
    $this->actingAs($kepalaBiro)->get(route('dispositions.edit', $disposition))->assertOk();
    $this->actingAs($kepalaBiro)->put(route('dispositions.update', $disposition), [
        'incoming_letter_id' => $letter->id,
        'instruction' => 'Arahan diperbarui Kepala Biro',
        'actions' => [2, 10],
        'attachment_info' => '2 berkas',
        'status' => DispositionStatus::InProgress->value,
        'forward_entry_ids' => [$entry1->id, $entry2->id],
    ])->assertRedirect(route('dispositions.show', $disposition));

    $disposition->refresh();
    expect($disposition->instruction)->toBe('Arahan diperbarui Kepala Biro')
        ->and($disposition->actions)->toBe([2, 10])
        ->and($disposition->recipients()->count())->toBe(2);

    // Super Admin can edit too.
    $this->actingAs($superAdmin)->put(route('dispositions.update', $disposition), [
        'incoming_letter_id' => $letter->id,
        'instruction' => 'Instruksi final oleh Super Admin',
        'actions' => [18],
        'status' => DispositionStatus::Completed->value,
        'forward_entry_ids' => [$entry2->id],
    ])->assertRedirect(route('dispositions.show', $disposition));

    expect($disposition->fresh()?->instruction)->toBe('Instruksi final oleh Super Admin')
        ->and($disposition->recipients()->pluck('user_id')->all())->toBe([$ketuaTim2->id]);

    // Surat terkait dikunci: halaman edit tidak memberi pilihan surat, dan
    // incoming_letter_id lain yang dikirim manual diabaikan.
    $this->actingAs($kepalaBiro)->get(route('dispositions.edit', $disposition))
        ->assertInertia(fn (Assert $page) => $page
            ->missing('incomingLetters')
            ->where('disposition.incoming_letter.id', $letter->id)
        );

    $otherLetter = IncomingLetter::factory()->create(['created_by' => $kepalaBiro->id]);
    $this->actingAs($kepalaBiro)->put(route('dispositions.update', $disposition), [
        'incoming_letter_id' => $otherLetter->id,
        'instruction' => 'Coba ganti surat',
        'status' => DispositionStatus::InProgress->value,
        'forward_entry_ids' => [$entry2->id],
    ])->assertRedirect(route('dispositions.show', $disposition));

    expect($disposition->fresh()?->incoming_letter_id)->toBe($letter->id);
});

test('dispositions list can be filtered and summarised by team', function () {
    $kepalaBiro = User::factory()->kepalaBiro()->create();
    $ketuaTimA = User::factory()->ketuaTim()->create();
    $ketuaTimB = User::factory()->ketuaTim()->create();
    ['entry' => $entryA] = rosterEntryFor($ketuaTimA, 'Tim A', 1);
    ['entry' => $entryB] = rosterEntryFor($ketuaTimB, 'Tim B', 2);

    $letterA = IncomingLetter::factory()->create(['created_by' => $kepalaBiro->id]);
    $letterB = IncomingLetter::factory()->create(['created_by' => $kepalaBiro->id]);

    $dispA = Disposition::factory()->create([
        'incoming_letter_id' => $letterA->id,
        'instruction' => 'Untuk Tim A.',
        'forward_entry_ids' => [$entryA->id],
        'created_by' => $kepalaBiro->id,
    ]);
    Disposition::factory()->create([
        'incoming_letter_id' => $letterB->id,
        'instruction' => 'Untuk Tim B.',
        'forward_entry_ids' => [$entryB->id],
        'created_by' => $kepalaBiro->id,
    ]);

    // Without a filter, the summary lists both teams.
    $this->actingAs($kepalaBiro)
        ->get(route('dispositions.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Dispositions/index')
            ->has('teamSummary', 2)
            ->has('teamOptions')
        );

    // Filtered by team A, only its disposition is returned.
    $this->actingAs($kepalaBiro)
        ->get(route('dispositions.index', ['team' => $entryA->id]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Dispositions/index')
            ->has('dispositions.data', 1)
            ->where('dispositions.data.0.id', $dispA->id)
            ->has('teamSummary', 0)
        );
});

test('ringkasan per tim dihitung dari ACC Ketua Tim tim itu sendiri', function () {
    $kepalaBiro = User::factory()->kepalaBiro()->create();
    $ketuaTimA = User::factory()->ketuaTim()->create();
    $ketuaTimB = User::factory()->ketuaTim()->create();
    $ketuaTimC = User::factory()->ketuaTim()->create();
    ['entry' => $entryA] = rosterEntryFor($ketuaTimA, 'Tim A', 1);
    ['entry' => $entryB] = rosterEntryFor($ketuaTimB, 'Tim B', 2);
    ['entry' => $entryC] = rosterEntryFor($ketuaTimC, 'Tim C', 3);

    // Diteruskan ke A & B; baru A yang ACC.
    $forwarded = Disposition::factory()->create([
        'incoming_letter_id' => IncomingLetter::factory()->create(['created_by' => $kepalaBiro->id])->id,
        'forward_entry_ids' => [$entryA->id, $entryB->id],
        'created_by' => $kepalaBiro->id,
        'stage' => DispositionStage::AwaitingTeam,
    ]);
    $forwarded->recipients()->create(['user_id' => $ketuaTimA->id, 'status' => DispositionStatus::Completed]);
    $forwarded->recipients()->create(['user_id' => $ketuaTimB->id, 'status' => DispositionStatus::Pending]);

    // Belum diteruskan ke C: tidak dihitung menunggu maupun selesai.
    Disposition::factory()->create([
        'incoming_letter_id' => IncomingLetter::factory()->create(['created_by' => $kepalaBiro->id])->id,
        'forward_entry_ids' => [$entryC->id],
        'created_by' => $kepalaBiro->id,
        'stage' => DispositionStage::AwaitingChief,
    ]);

    $this->actingAs($kepalaBiro)
        ->get(route('dispositions.index'))
        ->assertInertia(function (Assert $page) use ($entryA, $entryB, $entryC): void {
            $byId = collect($page->toArray()['props']['teamSummary'])->keyBy('id');

            expect($byId[$entryA->id])->toMatchArray(['total' => 1, 'done' => 1, 'awaiting_team' => 0])
                ->and($byId[$entryB->id])->toMatchArray(['total' => 1, 'done' => 0, 'awaiting_team' => 1])
                ->and($byId[$entryC->id])->toMatchArray(['total' => 1, 'done' => 0, 'awaiting_team' => 0]);
        });
});

test('edit sebelum diteruskan (termasuk menunggu ACC Kepala Biro) tidak membuat penerima', function () {
    $kepalaBiro = User::factory()->kepalaBiro()->create();
    $ketuaTim = User::factory()->ketuaTim()->create();
    ['entry' => $entry] = rosterEntryFor($ketuaTim, 'Tim Awal', 1);
    $letter = IncomingLetter::factory()->create(['created_by' => $kepalaBiro->id]);

    foreach ([DispositionStage::AwaitingSecretary, DispositionStage::AwaitingChief] as $stage) {
        $disposition = Disposition::factory()->create([
            'incoming_letter_id' => $letter->id,
            'forward_entry_ids' => [$entry->id],
            'created_by' => $kepalaBiro->id,
            'stage' => $stage,
        ]);

        $this->actingAs($kepalaBiro)->put(route('dispositions.update', $disposition), [
            'instruction' => 'Ubah sebelum diteruskan',
            'status' => DispositionStatus::Pending->value,
            'forward_entry_ids' => [$entry->id],
        ])->assertRedirect(route('dispositions.show', $disposition));

        $fresh = $disposition->fresh();
        expect($fresh?->recipients()->count())->toBe(0)
            ->and($fresh?->stage)->toBe($stage);
    }
});

test('tindak lanjut mengikuti alur peran dan menolak lompatan tahap', function () {
    $kepalaBiro = User::factory()->kepalaBiro()->create();
    $sekretaris = User::factory()->sekretaris()->create();
    $ketuaTim = User::factory()->ketuaTim()->create();
    ['entry' => $entry] = rosterEntryFor($ketuaTim, 'Tim Alur', 1);

    $letter = IncomingLetter::factory()->create(['created_by' => $sekretaris->id]);
    $disposition = Disposition::factory()->create([
        'incoming_letter_id' => $letter->id,
        'instruction' => 'Ikuti alur.',
        'forward_entry_ids' => [$entry->id],
        'created_by' => $kepalaBiro->id,
        'stage' => DispositionStage::AwaitingSecretary,
    ]);

    // Ketua Tim tidak bisa melompat: belum ada penerima / belum diteruskan.
    $this->actingAs($ketuaTim)
        ->post(route('dispositions.transition', $disposition), ['action' => 'terima'])
        ->assertForbidden();

    // Sekretaris ajukan ke Kepala Biro.
    $this->actingAs($sekretaris)
        ->post(route('dispositions.transition', $disposition), ['action' => 'ajukan'])
        ->assertRedirect();
    expect($disposition->fresh()?->stage)->toBe(DispositionStage::AwaitingChief);

    // Tidak bisa teruskan selama menunggu ACC Kepala Biro.
    $this->actingAs($sekretaris)
        ->post(route('dispositions.transition', $disposition), ['action' => 'teruskan'])
        ->assertForbidden();

    // Kepala Biro ACC -> kembali ke Sekretaris.
    $this->actingAs($kepalaBiro)
        ->post(route('dispositions.transition', $disposition), ['action' => 'acc_chief'])
        ->assertRedirect();
    expect($disposition->fresh()?->stage)->toBe(DispositionStage::AwaitingSecretary);

    // Sekretaris teruskan ke Ketua Tim.
    $this->actingAs($sekretaris)
        ->post(route('dispositions.transition', $disposition), ['action' => 'teruskan'])
        ->assertRedirect();
    expect($disposition->fresh()?->stage)->toBe(DispositionStage::AwaitingTeam);

    // Ketua Tim terima -> selesai.
    $this->actingAs($ketuaTim)
        ->post(route('dispositions.transition', $disposition), ['action' => 'terima'])
        ->assertRedirect();
    expect($disposition->fresh()?->stage)->toBe(DispositionStage::Done);

    // Ketua Tim batal -> kembali menunggu ACC Ketua Tim.
    $this->actingAs($ketuaTim)
        ->post(route('dispositions.transition', $disposition), ['action' => 'batal'])
        ->assertRedirect();
    expect($disposition->fresh()?->stage)->toBe(DispositionStage::AwaitingTeam);
});

test('ACC per Ketua Tim: tombol terima hilang untuk yang sudah ACC, selesai setelah semua ACC', function () {
    $kepalaBiro = User::factory()->kepalaBiro()->create();
    $sekretaris = User::factory()->sekretaris()->create();
    [$a, $b, $c] = User::factory()->ketuaTim()->count(3)->create()->all();
    $entries = [
        rosterEntryFor($a, 'Tim A', 1)['entry']->id,
        rosterEntryFor($b, 'Tim B', 2)['entry']->id,
        rosterEntryFor($c, 'Tim C', 3)['entry']->id,
    ];

    $letter = IncomingLetter::factory()->create(['created_by' => $sekretaris->id]);
    $disposition = Disposition::factory()->create([
        'incoming_letter_id' => $letter->id,
        'instruction' => 'Tiga tim.',
        'forward_entry_ids' => $entries,
        'created_by' => $kepalaBiro->id,
        'stage' => DispositionStage::AwaitingSecretary,
    ]);

    $this->actingAs($sekretaris)
        ->post(route('dispositions.transition', $disposition), ['action' => 'teruskan'])
        ->assertRedirect();
    expect($disposition->recipients()->count())->toBe(3);

    // A ACC: tahap tetap menunggu (1/3), A tidak bisa ACC lagi tapi bisa batal.
    $this->actingAs($a)
        ->post(route('dispositions.transition', $disposition), ['action' => 'terima'])
        ->assertRedirect();
    expect($disposition->fresh()?->stage)->toBe(DispositionStage::AwaitingTeam);

    $this->actingAs($a)
        ->get(route('dispositions.show', $disposition))
        ->assertInertia(fn (Assert $page) => $page
            ->where('abilities.accept', false)
            ->where('abilities.revert', true)
        );
    $this->actingAs($a)
        ->post(route('dispositions.transition', $disposition), ['action' => 'terima'])
        ->assertForbidden();

    // B yang belum ACC tetap melihat tombol terima.
    $this->actingAs($b)
        ->get(route('dispositions.show', $disposition))
        ->assertInertia(fn (Assert $page) => $page
            ->where('abilities.accept', true)
            ->where('abilities.revert', false)
        );

    // A batal: hanya baris A yang kembali pending.
    $this->actingAs($b)
        ->post(route('dispositions.transition', $disposition), ['action' => 'terima'])
        ->assertRedirect();
    $this->actingAs($a)
        ->post(route('dispositions.transition', $disposition), ['action' => 'batal'])
        ->assertRedirect();
    expect($disposition->recipients()->where('user_id', $a->id)->value('status'))->toBe(DispositionStatus::Pending)
        ->and($disposition->recipients()->where('user_id', $b->id)->value('status'))->toBe(DispositionStatus::Completed);

    // Semua ACC -> selesai.
    foreach ([$a, $c] as $user) {
        $this->actingAs($user)
            ->post(route('dispositions.transition', $disposition), ['action' => 'terima'])
            ->assertRedirect();
    }
    $fresh = $disposition->fresh();
    expect($fresh?->stage)->toBe(DispositionStage::Done)
        ->and($fresh?->status)->toBe(DispositionStatus::Completed)
        ->and($fresh?->completed_at)->not->toBeNull();
});

test('kepala biro sees disposable letters on the dispositions index', function () {
    $kepalaBiro = User::factory()->kepalaBiro()->create();
    $sekretaris = User::factory()->sekretaris()->create();
    $ketuaTim = User::factory()->ketuaTim()->create();

    IncomingLetter::factory()->create(['created_by' => $sekretaris->id]);

    $this->actingAs($kepalaBiro)
        ->get(route('dispositions.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Dispositions/index')
            ->where('tabMode', 'disposisi')
            ->has('disposableLetters', 1)
        );

    $this->actingAs($sekretaris)
        ->get(route('dispositions.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->has('disposableLetters', 0));

    $this->actingAs($ketuaTim)
        ->get(route('dispositions.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('tabMode', 'acc')
            ->has('disposableLetters', 0)
        );
});

test('disposition dapat dibuat tanpa catatan/arahan (opsional)', function () {
    $kepalaBiro = User::factory()->kepalaBiro()->create();
    $sekretaris = User::factory()->sekretaris()->create();
    $ketuaTim = User::factory()->ketuaTim()->create();
    ['entry' => $entry] = rosterEntryFor($ketuaTim, 'Tim Opsional', 1);

    $letter = IncomingLetter::factory()->create(['created_by' => $sekretaris->id]);

    $this->actingAs($kepalaBiro)->post('/dispositions', [
        'incoming_letter_id' => $letter->id,
        'forward_entry_ids' => [$entry->id],
    ])->assertRedirect();

    expect(Disposition::query()->firstOrFail()->instruction)->toBe('');
});

test('disposition forwarded roster reflects the managed roster', function () {
    $this->seed([KetuaTeamSeeder::class, ForwardRosterSeeder::class]);

    $kepalaBiro = User::factory()->kepalaBiro()->create();
    $sekretaris = User::factory()->sekretaris()->create();
    User::factory()->pegawai()->create(['name' => 'Pegawai Non-Team']);

    $letter = IncomingLetter::factory()->create(['created_by' => $sekretaris->id]);
    $maya = User::query()->where('email', 'maya.rachmawati@arsify.go.id')->firstOrFail();
    $mayaEntry = ForwardRosterEntry::query()->whereHas('members', fn ($q) => $q->where('user_id', $maya->id))->firstOrFail();

    $disposition = Disposition::factory()->create([
        'incoming_letter_id' => $letter->id,
        'instruction' => 'Teruskan ke ketua tim terkait.',
        'actions' => [2],
        'forward_entry_ids' => [$mayaEntry->id],
        'created_by' => $kepalaBiro->id,
    ]);
    $disposition->recipients()->create(['user_id' => $maya->id, 'status' => DispositionStatus::Pending]);

    $this->actingAs($kepalaBiro)
        ->get(route('dispositions.create'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Dispositions/create')
            ->has('forwardRoster', 23)
            ->where('forwardRoster.0.division_name', 'Perencanaan Kebutuhan, Pengadaan ASN, dan Seleksi Pejabat Pimpinan Tinggi')
            ->where('forwardRoster.0.members.0.name', 'Maya Rachmawati')
            ->where('forwardRoster.19.division_name', 'Disiplin Pegawai')
            ->has('forwardRoster.19.members', 0)
            ->where('forwardRoster.21.members.0.name', 'Sylvia Magdalena Polak')
            ->where('forwardRoster.22.division_name', 'CAN')
        );

    $this->actingAs($kepalaBiro)
        ->get(route('dispositions.edit', $disposition))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Dispositions/edit')
            ->has('forwardRoster', 23)
        );

    $this->actingAs($kepalaBiro)
        ->get(route('dispositions.show', $disposition))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Dispositions/show')
            ->has('forwardRoster', 23)
        );

    $this->actingAs($sekretaris)
        ->postJson("/api/dispositions/{$disposition->id}/generate")
        ->assertOk();

    $disposition->refresh();
    $zip = new ZipArchive;
    $opened = $zip->open(Storage::disk('local')->path((string) $disposition->document_path));
    expect($opened)->toBeTrue();
    $xml = $zip->getFromName('word/document.xml');
    $zip->close();

    expect($xml)->toContain('Maya Rachmawati')
        ->toContain('Sylvia Magdalena Polak')
        ->not->toContain('Pegawai Non-Team')
        ->not->toContain('Sekretaris Non-Team')
        ->not->toContain('Super Admin Non-Team');
});

test('dispositions awaiting the user action are flagged, counted and filterable', function () {
    $kepalaBiro = User::factory()->kepalaBiro()->create();
    $sekretaris = User::factory()->sekretaris()->create();
    $ketuaTimA = User::factory()->ketuaTim()->create();
    $ketuaTimB = User::factory()->ketuaTim()->create();
    ['entry' => $entryA] = rosterEntryFor($ketuaTimA, 'Tim A', 1);
    ['entry' => $entryB] = rosterEntryFor($ketuaTimB, 'Tim B', 2);

    $make = fn (DispositionStage $stage, array $entries) => Disposition::factory()->create([
        'incoming_letter_id' => IncomingLetter::factory()->create(['created_by' => $sekretaris->id])->id,
        'forward_entry_ids' => $entries,
        'created_by' => $kepalaBiro->id,
        'stage' => $stage,
    ]);

    $awaitingSecretary = $make(DispositionStage::AwaitingSecretary, [$entryA->id]);
    $awaitingChief = $make(DispositionStage::AwaitingChief, [$entryA->id]);
    $awaitingTeam = $make(DispositionStage::AwaitingTeam, [$entryA->id, $entryB->id]);
    $awaitingTeam->recipients()->create(['user_id' => $ketuaTimA->id, 'status' => DispositionStatus::Completed]);
    $awaitingTeam->recipients()->create(['user_id' => $ketuaTimB->id, 'status' => DispositionStatus::Pending]);
    $awaitingTeam2 = $make(DispositionStage::AwaitingTeam, [$entryB->id]);
    $awaitingTeam2->recipients()->create(['user_id' => $ketuaTimB->id, 'status' => DispositionStatus::Pending]);

    // Sekretaris: hanya yang menunggu diteruskan.
    $this->actingAs($sekretaris)->get('/dispositions')
        ->assertInertia(fn (Assert $page) => $page
            ->where('actionCount', 1)
            ->where('dispositions.data', fn ($rows) => collect($rows)
                ->filter(fn ($row) => $row['needs_my_action'])
                ->pluck('id')->all() === [$awaitingSecretary->id])
        );

    $this->actingAs($sekretaris)->get('/dispositions?action=1')
        ->assertInertia(fn (Assert $page) => $page
            ->where('filters.action', true)
            ->has('dispositions.data', 1)
            ->where('dispositions.data.0.id', $awaitingSecretary->id)
        );

    // Kepala Biro: yang menunggu ACC Kepala Biro.
    $this->actingAs($kepalaBiro)->get('/dispositions?action=1')
        ->assertInertia(fn (Assert $page) => $page
            ->where('actionCount', 1)
            ->where('dispositions.data.0.id', $awaitingChief->id)
        );

    // Ketua Tim A sudah ACC: tidak ada yang menunggu dia.
    $this->actingAs($ketuaTimA)->get('/dispositions?action=1')
        ->assertInertia(fn (Assert $page) => $page
            ->where('actionCount', 0)
            ->has('dispositions.data', 0)
        );

    // Ketua Tim B: dua disposisi belum ACC; dari salah satunya ada tautan ke yang lain.
    $this->actingAs($ketuaTimB)->get('/dispositions?action=1')
        ->assertInertia(fn (Assert $page) => $page->where('actionCount', 2));

    $this->actingAs($ketuaTimB)->get(route('dispositions.show', $awaitingTeam))
        ->assertInertia(fn (Assert $page) => $page->where('nextActionId', $awaitingTeam2->id));
});

test('editing a disposition ignores a manually submitted status', function () {
    $kepalaBiro = User::factory()->kepalaBiro()->create();
    $ketuaTim = User::factory()->ketuaTim()->create();
    ['entry' => $entry] = rosterEntryFor($ketuaTim, 'Tim A', 1);

    $disposition = Disposition::factory()->create([
        'incoming_letter_id' => IncomingLetter::factory()->create(['created_by' => $kepalaBiro->id])->id,
        'forward_entry_ids' => [$entry->id],
        'created_by' => $kepalaBiro->id,
        'stage' => DispositionStage::AwaitingSecretary,
        'status' => DispositionStatus::Pending,
    ]);

    $this->actingAs($kepalaBiro)->get(route('dispositions.edit', $disposition))
        ->assertInertia(fn (Assert $page) => $page
            ->missing('statusOptions')
            ->where('stageLabel', DispositionStage::AwaitingSecretary->label())
        );

    $this->actingAs($kepalaBiro)->put(route('dispositions.update', $disposition), [
        'instruction' => 'Diperbarui',
        'status' => DispositionStatus::Completed->value,
        'forward_entry_ids' => [$entry->id],
    ])->assertRedirect(route('dispositions.show', $disposition));

    // Tanpa field status sama sekali juga valid.
    $this->actingAs($kepalaBiro)->put(route('dispositions.update', $disposition), [
        'instruction' => 'Diperbarui lagi',
        'forward_entry_ids' => [$entry->id],
    ])->assertRedirect(route('dispositions.show', $disposition));

    expect($disposition->fresh()?->status)->toBe(DispositionStatus::Pending)
        ->and($disposition->fresh()?->instruction)->toBe('Diperbarui lagi');
});

test('kepala biro dan sekretaris diberi tahu setelah semua Ketua Tim ACC', function () {
    Notification::fake();

    $kepalaBiro = User::factory()->kepalaBiro()->create();
    $sekretaris = User::factory()->sekretaris()->create();
    [$a, $b] = User::factory()->ketuaTim()->count(2)->create()->all();
    $entries = [
        rosterEntryFor($a, 'Tim A', 1)['entry']->id,
        rosterEntryFor($b, 'Tim B', 2)['entry']->id,
    ];
    $disposition = Disposition::factory()->create([
        'incoming_letter_id' => IncomingLetter::factory()->create(['created_by' => $sekretaris->id])->id,
        'forward_entry_ids' => $entries,
        'created_by' => $kepalaBiro->id,
        'stage' => DispositionStage::AwaitingSecretary,
    ]);

    $this->actingAs($sekretaris)->post(route('dispositions.transition', $disposition), ['action' => 'teruskan']);
    $this->actingAs($a)->post(route('dispositions.transition', $disposition), ['action' => 'terima']);

    Notification::assertNotSentTo(
        [$kepalaBiro, $sekretaris],
        DispositionCompletedNotification::class,
    );

    $this->actingAs($b)->post(route('dispositions.transition', $disposition), ['action' => 'terima']);

    Notification::assertSentToTimes($kepalaBiro, DispositionCompletedNotification::class, 1);
    Notification::assertSentToTimes($sekretaris, DispositionCompletedNotification::class, 1);
    Notification::assertNotSentTo([$a, $b], DispositionCompletedNotification::class);
});

test('tim penerima dicatat saat diteruskan sehingga ringkasan tahan terhadap pergantian anggota', function () {
    $kepalaBiro = User::factory()->kepalaBiro()->create();
    $sekretaris = User::factory()->sekretaris()->create();
    $a = User::factory()->ketuaTim()->create();
    $pengganti = User::factory()->ketuaTim()->create();
    ['entry' => $entry] = rosterEntryFor($a, 'Tim A', 1);
    $disposition = Disposition::factory()->create([
        'incoming_letter_id' => IncomingLetter::factory()->create(['created_by' => $sekretaris->id])->id,
        'forward_entry_ids' => [$entry->id],
        'created_by' => $kepalaBiro->id,
        'stage' => DispositionStage::AwaitingSecretary,
    ]);

    $this->actingAs($sekretaris)->post(route('dispositions.transition', $disposition), ['action' => 'teruskan']);
    expect($disposition->recipients()->where('user_id', $a->id)->first()?->team_entry_ids)->toBe([$entry->id]);

    // Ketua Tim A diganti setelah disposisi diteruskan; ACC A tetap dihitung untuk Tim A.
    $entry->members()->update(['user_id' => $pengganti->id, 'name' => $pengganti->name]);
    $disposition->recipients()->update(['status' => DispositionStatus::Completed]);

    $this->actingAs($kepalaBiro)
        ->get(route('dispositions.index'))
        ->assertInertia(function (Assert $page) use ($entry): void {
            $byId = collect($page->toArray()['props']['teamSummary'])->keyBy('id');

            expect($byId[$entry->id])->toMatchArray(['total' => 1, 'done' => 1, 'awaiting_team' => 0]);
        });
});
