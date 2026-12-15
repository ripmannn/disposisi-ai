<?php

use App\Jobs\IndexDocumentJob;
use App\Models\Disposition;
use App\Models\DocumentEmbedding;
use App\Models\Event;
use App\Models\ForwardRosterEntry;
use App\Models\IncomingLetter;
use App\Models\User;
use App\Notifications\DispositionAssignedNotification;
use App\Notifications\DispositionAwaitingForwardNotification;
use App\Notifications\DispositionDueSoonNotification;
use App\Notifications\EventReminderNotification;
use Database\Seeders\RbacSeeder;
use Illuminate\Support\Facades\Notification;

beforeEach(function (): void {
    $this->seed(RbacSeeder::class);
});

test('a disposal notifies sekretaris, forwarding notifies the ketua tim', function () {
    Notification::fake();

    $kepalaBiro = User::factory()->kepalaBiro()->create();
    $sekretaris = User::factory()->sekretaris()->create();
    $ketuaTim = User::factory()->ketuaTim()->create();
    $letter = IncomingLetter::factory()->create(['created_by' => $sekretaris->id]);

    $entry = ForwardRosterEntry::query()->create([
        'division_name' => 'Tim Penguji',
        'sort_order' => 1,
        'is_active' => true,
    ]);
    $entry->members()->create(['user_id' => $ketuaTim->id, 'name' => $ketuaTim->name, 'sort_order' => 1]);

    // Kepala Biro disposes: Sekretaris is asked to forward it.
    $this->actingAs($kepalaBiro)->post('/dispositions', [
        'incoming_letter_id' => $letter->id,
        'instruction' => 'Tindak lanjuti segera.',
        'forward_entry_ids' => [$entry->id],
    ])->assertRedirect();

    Notification::assertSentTo($sekretaris, DispositionAwaitingForwardNotification::class);
    Notification::assertNotSentTo($ketuaTim, DispositionAssignedNotification::class);

    // Sekretaris forwards: the Ketua Tim is notified.
    $disposition = Disposition::query()->firstOrFail();
    $this->actingAs($sekretaris)
        ->post(route('dispositions.transition', $disposition), ['action' => 'teruskan'])
        ->assertRedirect();

    Notification::assertSentTo($ketuaTim, DispositionAssignedNotification::class);
});

test('disposition due reminder command notifies pending recipients', function () {
    Notification::fake();

    $admin = User::factory()->withRole('sekretaris')->create();
    $pegawai = User::factory()->withRole('pegawai')->create();
    $letter = IncomingLetter::factory()->create(['created_by' => $admin->id]);

    $disposition = Disposition::factory()->create([
        'incoming_letter_id' => $letter->id,
        'status' => 'pending',
        'due_date' => now()->toDateString(),
        'created_by' => $admin->id,
    ]);
    $disposition->recipients()->create(['user_id' => $pegawai->id, 'status' => 'pending']);

    $this->artisan('arsify:notify-disposition-due')->assertSuccessful();

    Notification::assertSentTo($pegawai, DispositionDueSoonNotification::class);
});

test('event reminder command notifies participants', function () {
    Notification::fake();

    $admin = User::factory()->withRole('sekretaris')->create();
    $pegawai = User::factory()->withRole('pegawai')->create();

    $event = Event::factory()->create([
        'start_at' => now()->addDay()->setTime(9, 0),
        'end_at' => now()->addDay()->setTime(11, 0),
        'created_by' => $admin->id,
    ]);
    $event->participants()->sync([$pegawai->id]);

    $this->artisan('arsify:notify-event-reminder')->assertSuccessful();

    Notification::assertSentTo($pegawai, EventReminderNotification::class);
});

test('index archive command only indexes final incoming letters', function () {
    $admin = User::factory()->withRole('sekretaris')->create();
    $final = IncomingLetter::factory()->create(['created_by' => $admin->id]);
    IncomingLetter::factory()->draft()->create(['created_by' => $admin->id]);

    $this->artisan('arsify:index-archive')->assertSuccessful();

    expect(DocumentEmbedding::query()
        ->where('document_type', 'incoming_letter')
        ->where('document_id', $final->id)
        ->exists())->toBeTrue()
        ->and(DocumentEmbedding::query()->count())->toBe(1);
});

test('queued indexing job drops embeddings when a letter stops being final', function () {
    $admin = User::factory()->withRole('sekretaris')->create();
    $letter = IncomingLetter::factory()->create(['created_by' => $admin->id]);

    IndexDocumentJob::dispatchSync('incoming_letter', $letter->id);
    expect(DocumentEmbedding::query()->count())->toBe(1);

    $letter->update(['status' => 'draft']);
    IndexDocumentJob::dispatchSync('incoming_letter', $letter->id);
    expect(DocumentEmbedding::query()->count())->toBe(0);

    // Soft-deleting a letter also clears its embedding.
    $letter->update(['status' => 'final']);
    IndexDocumentJob::dispatchSync('incoming_letter', $letter->id);
    $letter->delete();
    IndexDocumentJob::dispatchSync('incoming_letter', $letter->id);
    expect(DocumentEmbedding::query()->count())->toBe(0);
});
