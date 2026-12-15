<?php

use App\Enums\ExtractionStatus;
use App\Jobs\ProcessDocumentJob;
use App\Models\IncomingLetter;
use App\Models\User;
use App\Services\ActivityLogger;
use App\Services\GeminiService;
use App\Services\OcrService;
use App\Services\PdfInspectorService;
use Database\Seeders\RbacSeeder;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;

beforeEach(function (): void {
    Storage::fake('local');
    $this->seed(RbacSeeder::class);
});

test('vision extraction sends the document inline and reads the barcode-area sender', function () {
    config()->set('arsify.ai.gemini_api_key', 'test-key');
    config()->set('arsify.ai.use_vision', true);

    $admin = User::factory()->withRole('sekretaris')->create();
    $letter = IncomingLetter::factory()->draft()->create([
        'file_path' => 'incoming_letters/scan.png',
        'file_mime' => 'image/png',
        'extraction_status' => ExtractionStatus::Pending,
        'created_by' => $admin->id,
    ]);
    Storage::disk('local')->put('incoming_letters/scan.png', 'fake-image-bytes');

    Http::fake([
        '*' => Http::response([
            'candidates' => [[
                'content' => [
                    'parts' => [[
                        'text' => json_encode([
                            'letter_number' => ['value' => 'B-123/DTMS/XII/2026', 'confidence' => 0.95],
                            'letter_date' => ['value' => '2026-12-03', 'confidence' => 0.93],
                            'sender' => ['value' => 'Direktur Metodologi Statistik dan Sains Data', 'confidence' => 0.9],
                            'subject' => ['value' => 'Undangan Rapat Koordinasi', 'confidence' => 0.92],
                        ]),
                    ]],
                ],
            ]],
        ], 200),
    ]);

    (new ProcessDocumentJob($letter->id))->handle(
        app(OcrService::class),
        app(PdfInspectorService::class),
        app(GeminiService::class),
        app(ActivityLogger::class),
    );

    $letter->refresh();
    expect($letter->extraction_status)->toBe(ExtractionStatus::Success)
        ->and($letter->sender)->toBe('Direktur Metodologi Statistik dan Sains Data')
        ->and($letter->subject)->toBe('Undangan Rapat Koordinasi');

    Http::assertSent(function ($request): bool {
        $parts = $request['contents'][0]['parts'] ?? [];

        return collect($parts)->contains(
            fn ($part): bool => is_array($part) && isset($part['inline_data']),
        );
    });
});
