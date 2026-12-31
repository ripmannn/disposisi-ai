<?php

use App\Models\Classification;
use App\Models\Disposition;
use App\Models\IncomingLetter;
use App\Models\LetterLevel;
use App\Models\LetterNumberSequence;
use App\Models\ManuscriptType;
use App\Models\OutgoingLetter;
use App\Models\User;
use App\Services\NumberingService;
use Database\Seeders\MasterDataSeeder;
use Database\Seeders\RbacSeeder;
use Database\Seeders\SystemSettingSeeder;
use Illuminate\Validation\ValidationException;

beforeEach(function (): void {
    $this->seed([RbacSeeder::class, MasterDataSeeder::class, SystemSettingSeeder::class]);
});

test('outgoing letter numbering previews and allocates sequential unique numbers atomically', function () {
    $admin = User::factory()->withRole('sekretaris')->create();
    $manuscript = ManuscriptType::query()->firstOrFail();
    $level = LetterLevel::query()->firstOrFail();
    $classification = Classification::query()->firstOrFail();

    $preview1 = $this->actingAs($admin)->postJson('/api/outgoing-letters/preview-number', [
        'manuscript_type_id' => $manuscript->id,
        'letter_level_id' => $level->id,
        'classification_id' => $classification->id,
        'letter_date' => '2026-11-25',
    ]);
    $preview1->assertOk();
    $expectedFirst = $preview1->json('data.letter_number');

    // Preview again must return the exact same number (did not consume sequence).
    $this->actingAs($admin)->postJson('/api/outgoing-letters/preview-number', [
        'manuscript_type_id' => $manuscript->id,
        'letter_level_id' => $level->id,
        'classification_id' => $classification->id,
        'letter_date' => '2026-11-25',
    ])->assertJsonPath('data.letter_number', $expectedFirst);

    // Storing two letters generates two distinct sequential numbers.
    $this->actingAs($admin)->post('/outgoing-letters', [
        'manuscript_type_id' => $manuscript->id,
        'letter_level_id' => $level->id,
        'classification_id' => $classification->id,
        'letter_date' => '2026-11-25',
        'recipient' => 'Kepala Biro Umum',
        'subject' => 'Surat Pertama',
    ])->assertRedirect();

    $this->actingAs($admin)->post('/outgoing-letters', [
        'manuscript_type_id' => $manuscript->id,
        'letter_level_id' => $level->id,
        'classification_id' => $classification->id,
        'letter_date' => '2026-11-25',
        'recipient' => 'Kepala Biro Perencanaan',
        'subject' => 'Surat Kedua',
    ])->assertRedirect();

    $numbers = OutgoingLetter::query()->orderBy('id')->pluck('letter_number')->all();
    expect($numbers)->toHaveCount(2)
        ->and($numbers[0])->toBe($expectedFirst)
        ->and($numbers[1])->not->toBe($numbers[0]);

    $this->actingAs($admin)->get('/api/outgoing-letters/export')->assertOk();
});

test('nomor agenda otomatis dihitung ulang bila bentrok dengan penyimpanan bersamaan', function () {
    $numbering = app(NumberingService::class);
    $user = User::factory()->withRole('sekretaris')->create();

    // Nomor sudah dihitung, lalu "user lain" menyimpan nomor yang sama lebih dulu.
    $stale = $numbering->generateIncomingAgendaNumber();
    IncomingLetter::factory()->create(['agenda_number' => $stale, 'created_by' => $user->id]);
    $attempts = 0;

    $letter = $numbering->withUniqueNumber(function () use ($numbering, $user, $stale, &$attempts): IncomingLetter {
        return IncomingLetter::factory()->create([
            'agenda_number' => ++$attempts === 1 ? $stale : $numbering->generateIncomingAgendaNumber(),
            'created_by' => $user->id,
        ]);
    }, 'agenda_number');

    expect($attempts)->toBe(2)
        ->and($letter->agenda_number)->not->toBe($stale)
        ->and(IncomingLetter::query()->where('agenda_number', $stale)->count())->toBe(1);
});

test('nomor manual yang bentrok menjadi error validasi, bukan error 500', function () {
    $numbering = app(NumberingService::class);
    $user = User::factory()->withRole('sekretaris')->create();
    IncomingLetter::factory()->create(['agenda_number' => 'AGD-MANUAL-1', 'created_by' => $user->id]);

    expect(fn () => $numbering->withUniqueNumber(
        fn () => IncomingLetter::factory()->create(['agenda_number' => 'AGD-MANUAL-1', 'created_by' => $user->id]),
        'agenda_number',
        retry: false,
    ))->toThrow(ValidationException::class);
});

test('nomor disposisi otomatis dihitung ulang bila bentrok', function () {
    $numbering = app(NumberingService::class);
    $user = User::factory()->kepalaBiro()->create();
    $make = fn (string $number): Disposition => Disposition::factory()->create([
        'incoming_letter_id' => IncomingLetter::factory()->create(['created_by' => $user->id])->id,
        'disposition_number' => $number,
        'created_by' => $user->id,
    ]);

    $stale = $numbering->generateDispositionNumber();
    $make($stale);
    $attempts = 0;

    $disposition = $numbering->withUniqueNumber(function () use ($numbering, $make, $stale, &$attempts): Disposition {
        return $make(++$attempts === 1 ? $stale : $numbering->generateDispositionNumber());
    }, 'disposition_number');

    expect($attempts)->toBe(2)
        ->and($disposition->disposition_number)->not->toBe($stale);
});

test('nomor agenda saran yang tidak diubah tetap tersimpan berurutan', function () {
    $admin = User::factory()->withRole('sekretaris')->create();
    $suggested = app(NumberingService::class)->generateIncomingAgendaNumber();

    $this->actingAs($admin)->post('/incoming-letters', [
        'mode' => 'manual',
        'agenda_number' => '',
        'letter_number' => 'B-1/TEST/2026',
        'letter_date' => '2026-12-01',
        'received_date' => '2026-12-02',
        'sender' => 'Pengirim Uji',
        'subject' => 'Uji nomor otomatis',
        'urgency' => 'Biasa',
    ])->assertRedirect()->assertSessionHasNoErrors();

    expect(IncomingLetter::query()->where('agenda_number', $suggested)->exists())->toBeTrue();
});

test('nomor surat keluar tidak terpakai bila penyimpanan surat gagal', function () {
    $admin = User::factory()->withRole('sekretaris')->create();
    $classification = Classification::query()->firstOrFail();
    $payload = [
        'manuscript_type_id' => ManuscriptType::query()->firstOrFail()->id,
        'letter_level_id' => LetterLevel::query()->firstOrFail()->id,
        'classification_id' => $classification->id,
        'letter_date' => '2026-11-25',
        'recipient' => 'Kepala Biro Umum',
        'subject' => 'Surat Gagal',
    ];

    OutgoingLetter::creating(function (OutgoingLetter $letter): void {
        if ($letter->subject === 'Surat Gagal') {
            throw new RuntimeException('Simulasi gagal simpan');
        }
    });

    $this->withoutExceptionHandling();
    expect(fn () => $this->actingAs($admin)->post('/outgoing-letters', $payload))->toThrow(RuntimeException::class);

    $lastNumber = LetterNumberSequence::query()
        ->where('classification_id', $classification->id)
        ->where('year', 2026)
        ->value('last_number');
    expect($lastNumber ?? 0)->toBe(0);
});
