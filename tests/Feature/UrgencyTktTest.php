<?php

use App\Enums\IncomingLetterStatus;
use App\Models\Disposition;
use App\Models\IncomingLetter;
use App\Models\User;
use App\Services\DispositionDocumentService;
use Database\Seeders\RbacSeeder;
use Database\Seeders\SystemSettingSeeder;
use Illuminate\Support\Facades\Storage;

beforeEach(function (): void {
    Storage::fake('local');
    $this->seed([RbacSeeder::class, SystemSettingSeeder::class]);
});

test('sangat rahasia letters are confidential and hidden from regular users', function () {
    $admin = User::factory()->admin()->create();
    $pegawai = User::factory()->withRole('pegawai')->create();

    $letter = IncomingLetter::factory()->create([
        'urgency' => 'Sangat Rahasia',
        'status' => IncomingLetterStatus::Final,
        'created_by' => $admin->id,
    ]);

    expect($letter->isConfidential())->toBeTrue();

    $this->actingAs($pegawai)
        ->get(route('incoming-letters.show', $letter))
        ->assertForbidden();
});

test('tkt only marks S, R or B according to the urgency', function () {
    $admin = User::factory()->admin()->create();

    $cases = [
        'Sangat Rahasia' => '[S]',
        'Rahasia' => '[R]',
        'Biasa' => '[B]',
        'Penting' => 'S / R / B',
        'Sangat Penting' => 'S / R / B',
    ];

    foreach ($cases as $urgency => $expected) {
        $letter = IncomingLetter::factory()->create([
            'urgency' => $urgency,
            'status' => IncomingLetterStatus::Final,
            'created_by' => $admin->id,
        ]);

        $disposition = Disposition::factory()->create([
            'incoming_letter_id' => $letter->id,
            'forward_entry_ids' => [],
            'created_by' => $admin->id,
        ]);

        $path = app(DispositionDocumentService::class)->generateDocx($disposition);

        $zip = new ZipArchive;
        $zip->open(Storage::disk('local')->path($path));
        $xml = $zip->getFromName('word/document.xml');
        $zip->close();

        expect($xml)->toContain($expected);
    }
});
