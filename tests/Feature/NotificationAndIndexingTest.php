<?php

use App\Jobs\IndexDocumentJob;
use App\Models\Disposition;
use App\Models\DocumentEmbedding;
use App\Models\Event;
use App\Models\ForwardRosterEntry;
use App\Models\IncomingLetter;
use App\Models\User;
use App\Notifications\DispositionAssignedNotification;
use App\Notifications\DispositionDueSoonNotification;
use App\Notifications\EventReminderNotification;
use Database\Seeders\RbacSeeder;
use Illuminate\Support\Facades\Notification;

beforeEach(function (): void {
    $this->seed(RbacSeeder::class);
});

test('creating a disposition notifies every recipient', function () {
    Notification::fake();

    $admin = User::factory()->withRole('admin')->create();
    $pegawai = User::factory()->withRole('pegawai')->create();
    $letter = IncomingLetter::factory()->create(['created_by' => $admin->id]);

    $entry = ForwardRosterEntry::query()->create([
        'division_name' => 'Tim Penguji',
        'sort_order' => 1,
        'is_active' => true,
    ]);
    $entry->members()->create(['user_id' => $pegawai->id, 'name' => $pegawai->name, 'sort_order' => 1]);

    $this->actingAs($admin)->post('/dispositions', [
        'incoming_letter_id' => $letter->id,
        'instruction' => 'Tindak lanjuti segera.',
        'forward_entry_ids' => [$entry->id],
    ])->assertRedirect();

    Notification::assertSentTo($pegawai, DispositionAssignedNotification::class);
});

test('disposition due reminder command notifies pending recipients', function () {
    Notification::fake();

    $admin = User::factory()->withRole('admin')->create();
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

    $admin = User::factory()->withRole('admin')->create();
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
    $admin = User::factory()->withRole('admin')->create();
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
    $admin = User::factory()->withRole('admin')->create();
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
