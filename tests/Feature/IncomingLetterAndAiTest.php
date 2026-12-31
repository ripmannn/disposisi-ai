<?php

use App\Enums\ExtractionStatus;
use App\Enums\IncomingLetterStatus;
use App\Jobs\ProcessDocumentJob;
use App\Models\Disposition;
use App\Models\IncomingLetter;
use App\Models\User;
use App\Services\ActivityLogger;
use App\Services\GeminiService;
use App\Services\OcrService;
use App\Services\PdfInspectorService;
use Database\Seeders\RbacSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function (): void {
    Storage::fake('local');
    $this->seed(RbacSeeder::class);
});

test('admin can store manual incoming letter and view private preview', function () {
    $admin = User::factory()->withRole('sekretaris')->create();
    $file = UploadedFile::fake()->create('surat-resmi.pdf', 100, 'application/pdf');

    $response = $this->actingAs($admin)->post('/incoming-letters', [
        'mode' => 'manual',
        'letter_number' => 'B-101/SET/XI/2026',
        'letter_date' => '2026-11-20',
        'received_date' => '2026-11-21',
        'sender' => 'Kementerian PPN / Bappenas',
        'subject' => 'Undangan Rapat Koordinasi',
        'urgency' => 'Penting',
        'file' => $file,
    ]);

    $letter = IncomingLetter::query()->firstOrFail();
    $response->assertRedirect(route('incoming-letters.show', $letter));
    expect($letter->status)->toBe(IncomingLetterStatus::Final)
        ->and($letter->agenda_number)->toStartWith('AGD-');

    Storage::disk('local')->assertExists((string) $letter->file_path);

    $this->actingAs($admin)
        ->get(route('incoming-letters.preview', $letter))
        ->assertOk();
});

test('ai upload creates draft, runs ProcessDocumentJob, and requires manual verification', function () {
    Queue::fake();
    $admin = User::factory()->withRole('sekretaris')->create();
    $image = UploadedFile::fake()->create('scan-surat.png', 100, 'image/png');

    $response = $this->actingAs($admin)->post('/incoming-letters', [
        'mode' => 'ai',
        'received_date' => '2026-11-21',
        'urgency' => 'Biasa',
        'file' => $image,
    ]);

    $letter = IncomingLetter::query()->firstOrFail();
    $response->assertRedirect(route('incoming-letters.edit', $letter));

    expect($letter->status)->toBe(IncomingLetterStatus::Draft)
        ->and($letter->extraction_status)->toBe(ExtractionStatus::Pending);

    Queue::assertPushed(ProcessDocumentJob::class);

    // Draft incoming letter must not be counted in dashboard KPIs.
    $this->actingAs($admin)->get('/dashboard')
        ->assertInertia(fn ($page) => $page
            ->where('kpis.total_incoming', 0)
            ->where('kpis.draft_incoming_count', 1));

    // Mock OCR + Gemini response and run job synchronously.
    config()->set('arsify.ai.gemini_api_key', 'test-key');
    $ocrMock = Mockery::mock(OcrService::class);
    $ocrMock->shouldReceive('extractTextFromFile')
        ->once()
        ->andReturn('Nomor: UND-55/BAPPENAS/11/2026 Tanggal: 2026-11-18 Dari: Bappenas Perihal: Rapat Koordinasi Data');
    app()->instance(OcrService::class, $ocrMock);

    Http::fake([
        '*' => Http::response([
            'candidates' => [
                [
                    'content' => [
                        'parts' => [
                            [
                                'text' => json_encode([
                                    'letter_number' => ['value' => 'UND-55/BAPPENAS/11/2026', 'confidence' => 0.95],
                                    'letter_date' => ['value' => '2026-11-18', 'confidence' => 0.92],
                                    'sender' => ['value' => 'Bappenas', 'confidence' => 0.96],
                                    'subject' => ['value' => 'Rapat Koordinasi Data', 'confidence' => 0.90],
                                ]),
                            ],
                        ],
                    ],
                ],
            ],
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
        ->and($letter->status)->toBe(IncomingLetterStatus::Draft)
        ->and($letter->sender)->toBe('Bappenas')
        ->and($letter->letter_number)->toBe('UND-55/BAPPENAS/11/2026');

    // User verifies and saves as final.
    $this->actingAs($admin)->post(route('incoming-letters.verify', $letter), [
        'agenda_number' => $letter->agenda_number,
        'letter_number' => 'UND-55/BAPPENAS/11/2026',
        'letter_date' => '2026-11-18',
        'received_date' => '2026-11-21',
        'sender' => 'Bappenas',
        'subject' => 'Rapat Koordinasi Data',
        'urgency' => 'Biasa',
    ])->assertRedirect(route('incoming-letters.show', $letter));

    $letter->refresh();
    expect($letter->status)->toBe(IncomingLetterStatus::Final);
});

test('confidential rahasia documents are blocked from gemini ai on backend and logged', function () {
    Http::fake();
    $admin = User::factory()->withRole('sekretaris')->create();
    $pegawai = User::factory()->withRole('pegawai')->create();
    $file = UploadedFile::fake()->create('rahasia.png', 100, 'image/png');

    // Attempt creating via AI mode with Rahasia urgency must be rejected on backend.
    $this->actingAs($admin)->post('/incoming-letters', [
        'mode' => 'ai',
        'received_date' => '2026-11-21',
        'urgency' => 'Rahasia',
        'file' => $file,
    ])->assertSessionHasErrors('urgency');

    $this->assertDatabaseHas('activity_logs', [
        'action' => 'ai_extraction_skipped',
        'module' => 'incoming_letters',
    ]);

    // Existing confidential letter cannot trigger AI re-extraction.
    $secretLetter = IncomingLetter::factory()->confidential()->create([
        'file_path' => 'incoming_letters/secret.png',
        'file_mime' => 'image/png',
        'created_by' => $admin->id,
    ]);

    $this->actingAs($admin)
        ->postJson("/api/incoming-letters/{$secretLetter->id}/ai-extract")
        ->assertStatus(422)
        ->assertJson(['success' => false]);

    // Running job directly on Rahasia must never call Gemini.
    (new ProcessDocumentJob($secretLetter->id))->handle(
        app(OcrService::class),
        app(PdfInspectorService::class),
        app(GeminiService::class),
        app(ActivityLogger::class),
    );
    Http::assertNothingSent();

    // Pegawai cannot view Rahasia letter.
    $this->actingAs($pegawai)
        ->get(route('incoming-letters.show', $secretLetter))
        ->assertForbidden();
});

test('incoming letters can be imported via csv and exported as xlsx', function () {
    $admin = User::factory()->withRole('sekretaris')->create();

    $csvContent = "nomor_surat,tanggal_surat,tanggal_terima,asal_surat,perihal,urgensi\n"
        ."B-200/SET/11/2026,2026-11-10,2026-11-11,BPS Provinsi,Laporan Bulanan,Biasa\n";
    $csvFile = UploadedFile::fake()->createWithContent('import.csv', $csvContent);

    $this->actingAs($admin)
        ->postJson('/api/incoming-letters/import', ['file' => $csvFile])
        ->assertOk()
        ->assertJsonPath('data.imported', 1);

    $this->assertDatabaseHas('incoming_letters', [
        'letter_number' => 'B-200/SET/11/2026',
        'sender' => 'BPS Provinsi',
    ]);

    $exportResponse = $this->actingAs($admin)->get('/api/incoming-letters/export');
    $exportResponse->assertOk();
});

test('ai extract endpoint surfaces actionable error when ocr binary or gemini key is missing', function () {
    $admin = User::factory()->withRole('sekretaris')->create();

    $letter = IncomingLetter::factory()->draft()->create([
        'file_path' => 'incoming_letters/scan.jpg',
        'file_mime' => 'image/jpeg',
        'extraction_status' => ExtractionStatus::Failed,
        'created_by' => $admin->id,
    ]);
    Storage::disk('local')->put('incoming_letters/scan.jpg', 'fake-image-bytes');

    $ocrMock = Mockery::mock(OcrService::class);
    $ocrMock->shouldReceive('extractTextFromFile')
        ->once()
        ->andThrow(new RuntimeException('Tesseract OCR belum terpasang.'));
    app()->instance(OcrService::class, $ocrMock);

    $this->actingAs($admin)
        ->postJson("/api/incoming-letters/{$letter->id}/ai-extract", ['sync' => true])
        ->assertStatus(422)
        ->assertJsonPath('success', false);

    $letter->refresh();
    expect($letter->extraction_status)->toBe(ExtractionStatus::Failed)
        ->and($letter->extraction_error)->toContain('Tesseract OCR belum terpasang');
});

test('draft incoming letters are only visible to the secretary', function () {
    $sekretaris = User::factory()->sekretaris()->create();
    $kepalaBiro = User::factory()->kepalaBiro()->create();

    $draft = IncomingLetter::factory()->draft()->create(['created_by' => $sekretaris->id]);

    // Sekretaris (pembuat surat) dapat melihat draft.
    $this->actingAs($sekretaris)->get(route('incoming-letters.show', $draft))->assertOk();
    $this->actingAs($sekretaris)
        ->get(route('incoming-letters.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('IncomingLetters/index')
            ->has('letters.data', 1)
            ->where('canSeeDrafts', true)
        );

    // Kepala Biro tidak boleh melihat draft, baik membuka maupun di daftar.
    $this->actingAs($kepalaBiro)->get(route('incoming-letters.show', $draft))->assertForbidden();
    $this->actingAs($kepalaBiro)
        ->get(route('incoming-letters.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('IncomingLetters/index')
            ->has('letters.data', 0)
            ->where('canSeeDrafts', false)
        );
});

test('incoming letters can be filtered to those awaiting disposition', function () {
    $sekretaris = User::factory()->sekretaris()->create();
    $kepalaBiro = User::factory()->kepalaBiro()->create();

    $awaiting = IncomingLetter::factory()->create(['created_by' => $sekretaris->id]);
    $disposed = IncomingLetter::factory()->create(['created_by' => $sekretaris->id]);

    Disposition::factory()->create([
        'incoming_letter_id' => $disposed->id,
        'instruction' => 'Sudah didisposisi.',
        'created_by' => $kepalaBiro->id,
    ]);

    $this->actingAs($kepalaBiro)
        ->get(route('incoming-letters.index', ['awaiting_disposition' => 1]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('IncomingLetters/index')
            ->has('letters.data', 1)
            ->where('letters.data.0.id', $awaiting->id)
            ->where('letters.data.0.dispositions_count', 0)
        );
});

test('impor surat masuk dibatalkan seluruhnya bila satu baris gagal disimpan', function () {
    $admin = User::factory()->withRole('sekretaris')->create();
    $csvContent = "nomor_surat,tanggal_surat,tanggal_terima,asal_surat,perihal,urgensi\n"
        ."B-201/SET/11/2026,2026-11-10,2026-11-11,BPS Provinsi,Baris Satu,Biasa\n"
        ."B-202/SET/11/2026,2026-11-10,2026-11-11,BPS Provinsi,Baris Gagal,Biasa\n";

    // Simulasikan kegagalan database pada baris kedua.
    IncomingLetter::creating(function (IncomingLetter $letter): void {
        if ($letter->subject === 'Baris Gagal') {
            throw new RuntimeException('Simulasi gagal simpan');
        }
    });

    $this->withoutExceptionHandling();
    expect(fn () => $this->actingAs($admin)->postJson('/api/incoming-letters/import', [
        'file' => UploadedFile::fake()->createWithContent('import.csv', $csvContent),
    ]))->toThrow(RuntimeException::class);

    expect(IncomingLetter::query()->whereIn('letter_number', ['B-201/SET/11/2026', 'B-202/SET/11/2026'])->count())->toBe(0);
});
