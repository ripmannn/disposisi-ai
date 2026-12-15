<?php

use App\Models\Classification;
use App\Models\LetterLevel;
use App\Models\ManuscriptType;
use App\Models\OutgoingLetter;
use App\Models\User;
use Database\Seeders\MasterDataSeeder;
use Database\Seeders\RbacSeeder;
use Database\Seeders\SystemSettingSeeder;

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
