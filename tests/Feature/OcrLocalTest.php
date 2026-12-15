<?php

use App\Enums\IncomingLetterStatus;
use App\Models\IncomingLetter;
use App\Models\User;
use App\Services\OcrService;
use Database\Seeders\RbacSeeder;
use Illuminate\Support\Facades\Storage;

beforeEach(function (): void {
    Storage::fake('local');
    $this->seed(RbacSeeder::class);
});

test('the ocr endpoint returns regex candidates from local ocr text', function () {
    $admin = User::factory()->withRole('sekretaris')->create();

    $ocr = Mockery::mock(OcrService::class);
    $ocr->shouldReceive('extractTextFromFile')
        ->once()
        ->andReturn("Nomor : X-1/ABC/2026\nTanggal : 1 Januari 2026\nPerihal : Tes OCR");
    app()->instance(OcrService::class, $ocr);

    $this->actingAs($admin)->postJson('/api/ocr/extract', [
        'images' => [base64_encode('fake-image-bytes')],
        'mime' => 'image/png',
    ])->assertOk()
        ->assertJsonPath('success', true)
        ->assertJsonPath('data.fields.letter_number.0', 'X-1/ABC/2026')
        ->assertJsonPath('data.fields.letter_date.0', '2026-01-01')
        ->assertJsonPath('data.fields.subject.0', 'Tes OCR');
});

test('the ocr render endpoint returns a preview image for a pdf', function () {
    $admin = User::factory()->withRole('sekretaris')->create();

    $ocr = Mockery::mock(OcrService::class);
    $ocr->shouldReceive('renderPdfPageToPng')->once()->andReturn('PNGBYTES');
    app()->instance(OcrService::class, $ocr);

    $this->actingAs($admin)->postJson('/api/ocr/render', [
        'file' => base64_encode('%PDF-1.4 fake'),
        'mime' => 'application/pdf',
        'page' => 1,
    ])->assertOk()
        ->assertJsonPath('success', true)
        ->assertJsonPath('data.mime', 'image/png')
        ->assertJsonPath('data.image', base64_encode('PNGBYTES'));
});

test('the ocr endpoint is forbidden for users without a create permission', function () {
    $pegawai = User::factory()->withRole('pegawai')->create();

    $this->actingAs($pegawai)->postJson('/api/ocr/extract', [
        'images' => [base64_encode('fake')],
        'mime' => 'image/png',
    ])->assertForbidden();
});

test('a letter can be stored through the ocr mode and becomes final', function () {
    $admin = User::factory()->withRole('sekretaris')->create();

    $this->actingAs($admin)->post('/incoming-letters', [
        'mode' => 'ocr',
        'agenda_number' => 'AGD-2026-9001',
        'letter_number' => 'B-9/OCR/2026',
        'letter_date' => '2026-01-02',
        'received_date' => '2026-01-03',
        'sender' => 'Direktur Metodologi Statistik dan Sains Data',
        'subject' => 'Tes OCR',
        'urgency' => 'Biasa',
    ])->assertRedirect();

    $letter = IncomingLetter::query()->firstOrFail();

    expect($letter->status)->toBe(IncomingLetterStatus::Final)
        ->and($letter->letter_number)->toBe('B-9/OCR/2026');
});
