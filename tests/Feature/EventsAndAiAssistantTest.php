<?php

use App\Enums\IncomingLetterStatus;
use App\Models\Event;
use App\Models\IncomingLetter;
use App\Models\User;
use App\Services\SemanticSearchService;
use Database\Seeders\RbacSeeder;

beforeEach(function (): void {
    $this->seed(RbacSeeder::class);
});

test('events can be created, rescheduled via drag and drop, and exported', function () {
    $admin = User::factory()->withRole('sekretaris')->create();
    $pegawai = User::factory()->withRole('pegawai')->create();

    $this->actingAs($admin)->post('/events', [
        'title' => 'Rapat Evaluasi Kinerja',
        'start_at' => '2026-11-26 09:00',
        'end_at' => '2026-11-26 11:00',
        'location' => 'Ruang Rapat Sestama',
        'event_type' => 'Rapat',
        'participant_ids' => [$pegawai->id],
    ])->assertRedirect();

    $event = Event::query()->firstOrFail();

    $this->actingAs($admin)->patch("/events/{$event->id}/reschedule", [
        'start_at' => '2026-11-28 10:00',
        'end_at' => '2026-11-28 12:00',
    ])->assertRedirect();

    expect($event->fresh()?->start_at->format('Y-m-d H:i'))->toBe('2026-11-28 10:00');

    $this->actingAs($admin)->get('/api/events/export')->assertOk();
});

test('ai assistant enforces permission-aware retrieval and excludes confidential documents from pegawai', function () {
    $admin = User::factory()->withRole('sekretaris')->create();
    $pegawai = User::factory()->withRole('pegawai')->create();
    $search = app(SemanticSearchService::class);

    $publicLetter = IncomingLetter::factory()->create([
        'sender' => 'Kementerian PPN / Bappenas',
        'subject' => 'Undangan Rapat Koordinasi Bappenas Agustus',
        'status' => IncomingLetterStatus::Final,
        'created_by' => $admin->id,
    ]);
    $secretLetter = IncomingLetter::factory()->confidential()->create([
        'sender' => 'Bappenas Rahasia',
        'subject' => 'Dokumen Rahasia Bappenas Audit',
        'status' => IncomingLetterStatus::Final,
        'created_by' => $admin->id,
    ]);

    $search->indexIncomingLetter($publicLetter);
    $search->indexIncomingLetter($secretLetter);

    // Pegawai asks AI about Bappenas -> must only receive publicLetter reference, never secretLetter.
    $pegawaiResponse = $this->actingAs($pegawai)->postJson('/api/ai/chat', [
        'question' => 'Carikan surat Bappenas',
    ]);
    $pegawaiResponse->assertOk();

    $pegawaiRefs = collect($pegawaiResponse->json('data.references'))->pluck('document_id')->all();
    expect($pegawaiRefs)->toContain($publicLetter->id)
        ->not->toContain($secretLetter->id);

    // Admin has search_confidential permission -> sees both.
    $adminResponse = $this->actingAs($admin)->postJson('/api/ai/chat', [
        'question' => 'Carikan surat Bappenas',
    ]);
    $adminResponse->assertOk();

    $adminRefs = collect($adminResponse->json('data.references'))->pluck('document_id')->all();
    expect($adminRefs)->toContain($publicLetter->id)
        ->toContain($secretLetter->id);
});

test('tanya AI dibatasi per pengguna per menit dan per hari', function () {
    config(['arsify.ai.chat_per_minute' => 2, 'arsify.ai.chat_per_day' => 3]);
    $pegawai = User::factory()->withRole('pegawai')->create();
    $lain = User::factory()->withRole('pegawai')->create();
    $ask = fn (User $user) => $this->actingAs($user)->postJson('/api/ai/chat', ['question' => 'Surat terbaru?']);

    $ask($pegawai)->assertOk();
    $ask($pegawai)->assertOk();
    $ask($pegawai)
        ->assertStatus(429)
        ->assertJsonPath('message', 'Terlalu banyak pertanyaan dalam waktu singkat. Tunggu sebentar lalu coba lagi.')
        ->assertHeader('Retry-After');

    // Batas dihitung per pengguna: pengguna lain tidak ikut terblokir.
    $ask($lain)->assertOk();

    // Setelah menit berganti, batas harian (3) yang berlaku.
    $this->travel(2)->minutes();
    $ask($pegawai)->assertOk();
    $ask($pegawai)
        ->assertStatus(429)
        ->assertJsonPath('message', 'Batas pertanyaan Tanya AI hari ini sudah tercapai. Coba lagi besok.');
});
