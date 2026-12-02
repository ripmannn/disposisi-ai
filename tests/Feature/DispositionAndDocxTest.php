<?php

use App\Enums\DispositionStatus;
use App\Models\Disposition;
use App\Models\IncomingLetter;
use App\Models\User;
use Database\Seeders\KetuaTeamSeeder;
use Database\Seeders\RbacSeeder;
use Database\Seeders\SystemSettingSeeder;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function (): void {
    Storage::fake('local');
    $this->seed([RbacSeeder::class, SystemSettingSeeder::class]);
});

test('disposition requires final incoming letter, supports recipient status update, and generates docx', function () {
    $admin = User::factory()->withRole('admin')->create();
    $pegawai = User::factory()->withRole('pegawai')->create();

    $draftLetter = IncomingLetter::factory()->draft()->create(['created_by' => $admin->id]);
    $finalLetter = IncomingLetter::factory()->create(['created_by' => $admin->id]);

    // Draft letter cannot be dispositioned.
    $this->actingAs($admin)->post('/dispositions', [
        'incoming_letter_id' => $draftLetter->id,
        'instruction' => 'Tindak lanjuti segera.',
        'recipient_ids' => [$pegawai->id],
    ])->assertSessionHasErrors('incoming_letter_id');

    // Final letter can be dispositioned with checklist actions and attachment info.
    $this->actingAs($admin)->post('/dispositions', [
        'incoming_letter_id' => $finalLetter->id,
        'instruction' => 'Siapkan bahan rapat untuk Sestama.',
        'actions' => [2, 10, 15, 18],
        'attachment_info' => '1 berkas',
        'recipient_ids' => [$pegawai->id],
    ])->assertRedirect();

    $disposition = Disposition::query()->firstOrFail();
    expect($disposition->actions)->toBe([2, 10, 15, 18])
        ->and($disposition->attachment_info)->toBe('1 berkas');

    // Assigned pegawai can view and update response status.
    $this->actingAs($pegawai)->get(route('dispositions.show', $disposition))->assertOk();
    $this->actingAs($pegawai)->patch(route('dispositions.status', $disposition), [
        'status' => DispositionStatus::Completed->value,
        'response_notes' => 'Bahan paparan telah dikirim ke Sestama.',
    ])->assertRedirect();

    expect($disposition->fresh()?->status)->toBe(DispositionStatus::Completed);

    // Generate & verify real DOCX archive.
    $this->actingAs($admin)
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
        ->toContain('Siapkan bahan rapat untuk Sestama.');

    $this->actingAs($admin)->get("/api/dispositions/{$disposition->id}/download")->assertOk();
});

test('super admin, admin, and pimpinan can edit disposition while pegawai cannot', function () {
    $superAdmin = User::factory()->superAdmin()->create();
    $admin = User::factory()->admin()->create();
    $pimpinan = User::factory()->pimpinan()->create();
    $pegawai = User::factory()->pegawai()->create();
    $pegawai2 = User::factory()->pegawai()->create();

    $letter = IncomingLetter::factory()->create(['created_by' => $admin->id]);
    $disposition = Disposition::factory()->create([
        'incoming_letter_id' => $letter->id,
        'instruction' => 'Instruksi awal',
        'actions' => [1],
        'created_by' => $pimpinan->id,
    ]);
    $disposition->recipients()->create(['user_id' => $pegawai->id, 'status' => DispositionStatus::Pending]);

    $this->actingAs($pegawai)->get(route('dispositions.edit', $disposition))->assertForbidden();

    $this->actingAs($pegawai)->put(route('dispositions.update', $disposition), [
        'incoming_letter_id' => $letter->id,
        'instruction' => 'Coba ubah',
        'status' => DispositionStatus::Pending->value,
        'recipient_ids' => [$pegawai->id],
    ])->assertForbidden();

    // Pimpinan can edit disposition.
    $this->actingAs($pimpinan)->get(route('dispositions.edit', $disposition))->assertOk();
    $this->actingAs($pimpinan)->put(route('dispositions.update', $disposition), [
        'incoming_letter_id' => $letter->id,
        'instruction' => 'Arahan diperbarui oleh Pimpinan',
        'actions' => [2, 10],
        'attachment_info' => '1 lampiran',
        'status' => DispositionStatus::Pending->value,
        'recipient_ids' => [$pegawai->id],
    ])->assertRedirect(route('dispositions.show', $disposition));

    expect($disposition->fresh()?->instruction)->toBe('Arahan diperbarui oleh Pimpinan')
        ->and($disposition->fresh()?->actions)->toBe([2, 10]);

    // Admin can edit disposition.
    $this->actingAs($admin)->get(route('dispositions.edit', $disposition))->assertOk();
    $this->actingAs($admin)->put(route('dispositions.update', $disposition), [
        'incoming_letter_id' => $letter->id,
        'instruction' => 'Instruksi diperbarui oleh Admin',
        'actions' => [2, 15],
        'attachment_info' => '2 berkas',
        'status' => DispositionStatus::InProgress->value,
        'recipient_ids' => [$pegawai->id, $pegawai2->id],
    ])->assertRedirect(route('dispositions.show', $disposition));

    $disposition->refresh();
    expect($disposition->instruction)->toBe('Instruksi diperbarui oleh Admin')
        ->and($disposition->actions)->toBe([2, 15])
        ->and($disposition->attachment_info)->toBe('2 berkas')
        ->and($disposition->recipients()->count())->toBe(2);

    // Super Admin can edit disposition too.
    $this->actingAs($superAdmin)->put(route('dispositions.update', $disposition), [
        'incoming_letter_id' => $letter->id,
        'instruction' => 'Instruksi final oleh Super Admin',
        'actions' => [18],
        'status' => DispositionStatus::Completed->value,
        'recipient_ids' => [$pegawai2->id],
    ])->assertRedirect(route('dispositions.show', $disposition));

    expect($disposition->fresh()?->instruction)->toBe('Instruksi final oleh Super Admin')
        ->and($disposition->recipients()->pluck('user_id')->all())->toBe([$pegawai2->id]);
});

test('disposition forwarded roster only includes seeded ketua tim', function () {
    $this->seed(KetuaTeamSeeder::class);

    $superAdmin = User::factory()->superAdmin()->create(['name' => 'Super Admin Non-Team']);
    $admin = User::factory()->admin()->create(['name' => 'Admin Non-Team']);
    $sestamaPimpinan = User::factory()->pimpinan()->create(['name' => 'Pimpinan Non-Biro-SDM']);
    $pegawai = User::factory()->pegawai()->create(['name' => 'Pegawai Non-Team']);

    $letter = IncomingLetter::factory()->create(['created_by' => $admin->id]);
    $maya = User::query()->where('email', 'maya.rachmawati@arsify.go.id')->firstOrFail();

    $disposition = Disposition::factory()->create([
        'incoming_letter_id' => $letter->id,
        'instruction' => 'Teruskan ke ketua tim terkait.',
        'actions' => [2],
        'created_by' => $sestamaPimpinan->id,
    ]);
    $disposition->recipients()->create(['user_id' => $maya->id, 'status' => DispositionStatus::Pending]);

    $this->actingAs($admin)
        ->get(route('dispositions.create'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Dispositions/Create')
            ->has('employees', 21)
            ->where('employees.0.name', 'Maya Rachmawati')
            ->where('employees.20.name', 'Sylvia Magdalena Polak')
        );

    $this->actingAs($admin)
        ->get(route('dispositions.edit', $disposition))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Dispositions/Edit')
            ->has('employees', 21)
        );

    $this->actingAs($admin)
        ->get(route('dispositions.show', $disposition))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Dispositions/Show')
            ->has('rosterUsers', 21)
        );

    $this->actingAs($admin)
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
        ->not->toContain('Admin Non-Team')
        ->not->toContain('Super Admin Non-Team')
        ->not->toContain('Pimpinan Non-Biro-SDM');
});
