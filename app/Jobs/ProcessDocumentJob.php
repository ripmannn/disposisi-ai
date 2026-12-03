<?php

namespace App\Jobs;

use App\Enums\ExtractionStatus;
use App\Models\IncomingLetter;
use App\Models\SystemSetting;
use App\Services\ActivityLogger;
use App\Services\GeminiService;
use App\Services\OcrService;
use App\Services\PdfInspectorService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Storage;
use Throwable;

class ProcessDocumentJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 2;

    public function __construct(
        public readonly int $incomingLetterId,
    ) {}

    public function handle(
        OcrService $ocrService,
        PdfInspectorService $pdfInspector,
        GeminiService $geminiService,
        ActivityLogger $activityLogger,
    ): void {
        $letter = IncomingLetter::query()->find($this->incomingLetterId);
        if ($letter === null) {
            return;
        }

        $blockConfidential = SystemSetting::getValue('ai_block_confidential') !== null
            ? SystemSetting::getValue('ai_block_confidential') === '1'
            : (bool) config('arsify.ai.block_confidential', true);

        // Mandatory backend guard: Rahasia documents MUST NEVER be sent to Gemini.
        if ($blockConfidential && $letter->isConfidential()) {
            $letter->update([
                'extraction_status' => ExtractionStatus::Skipped,
                'extraction_error' => 'Dokumen Rahasia dilarang diproses oleh AI.',
            ]);

            $activityLogger->log(
                action: 'ai_extraction_skipped',
                module: 'incoming_letters',
                recordId: $letter->id,
                description: 'Ekstraksi AI dilewati: dokumen Rahasia.',
                newValues: ['reason' => 'confidential_document'],
            );

            return;
        }

        if ($letter->file_path === null || ! Storage::disk('local')->exists($letter->file_path)) {
            $letter->update([
                'extraction_status' => ExtractionStatus::Failed,
                'extraction_error' => 'Ekstraksi gagal, isi manual (file tidak ditemukan).',
            ]);

            return;
        }

        $letter->update([
            'extraction_status' => ExtractionStatus::Processing,
            'extraction_error' => null,
        ]);

        $absolutePath = Storage::disk('local')->path($letter->file_path);
        $mime = $letter->file_mime ?? 'application/pdf';

        try {
            if ($mime === 'application/pdf') {
                $maxPages = (int) (SystemSetting::getValue('ai_max_pdf_pages') ?? config('arsify.ai.max_pdf_pages', 10));
                if ($pdfInspector->countPages($absolutePath) > $maxPages) {
                    $letter->update([
                        'extraction_status' => ExtractionStatus::Failed,
                        'extraction_error' => "Jumlah halaman PDF melebihi batas maksimal {$maxPages} halaman.",
                    ]);

                    return;
                }
            }

            $useVision = (bool) config('arsify.ai.use_vision', false)
                && in_array($mime, ['application/pdf', 'image/jpeg', 'image/png'], true)
                && (string) config('arsify.ai.gemini_api_key', '') !== '';

            if ($useVision) {
                // Let Gemini read the page (incl. the barcode/signature block) directly,
                // so the sender does not depend on local OCR quality.
                $metadata = $geminiService->extractMetadataFromFile($absolutePath, $mime);
            } else {
                $ocrText = $ocrService->extractTextFromFile($absolutePath, $mime);
                if (mb_strlen(trim($ocrText)) < 15) {
                    $letter->update([
                        'extraction_status' => ExtractionStatus::Failed,
                        'extraction_error' => 'Ekstraksi gagal, isi manual (tidak ada teks yang terbaca dari dokumen).',
                    ]);

                    $activityLogger->log(
                        action: 'ai_extraction_failed',
                        module: 'incoming_letters',
                        recordId: $letter->id,
                        description: 'OCR tidak menghasilkan teks yang memadai.',
                    );

                    return;
                }

                $metadata = $geminiService->extractMetadata($ocrText);
            }
            $minConfidence = (float) config('arsify.ai.min_confidence', 0.45);

            $confidences = [
                $metadata['letter_number']['confidence'],
                $metadata['letter_date']['confidence'],
                $metadata['sender']['confidence'],
                $metadata['subject']['confidence'],
            ];
            $avgConfidence = array_sum($confidences) / count($confidences);

            if ($avgConfidence < $minConfidence) {
                $letter->update([
                    'extraction_status' => ExtractionStatus::Failed,
                    'extracted_metadata' => $metadata,
                    'extraction_error' => 'Ekstraksi gagal, isi manual (tingkat keyakinan rendah).',
                ]);

                return;
            }

            $letterDate = $metadata['letter_date']['value'];
            $validDate = is_string($letterDate) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $letterDate) === 1
                ? $letterDate
                : $letter->letter_date?->format('Y-m-d');

            // Keep status as draft — AI must never auto-finalize official records.
            $letter->update([
                'letter_number' => $metadata['letter_number']['value'] ?? $letter->letter_number,
                'letter_date' => $validDate,
                'sender' => $metadata['sender']['value'] ?? $letter->sender,
                'subject' => $metadata['subject']['value'] ?? $letter->subject,
                'extracted_metadata' => $metadata,
                'extraction_status' => ExtractionStatus::Success,
                'extraction_error' => null,
            ]);

            $activityLogger->log(
                action: 'ai_extraction_completed',
                module: 'incoming_letters',
                recordId: $letter->id,
                description: 'Ekstraksi metadata AI berhasil disimpan sebagai draft.',
                newValues: ['extracted_metadata' => $metadata],
            );
        } catch (Throwable $e) {
            $reason = trim($e->getMessage());
            $friendlyError = $reason !== ''
                ? "Ekstraksi gagal, isi manual. ({$reason})"
                : 'Ekstraksi gagal, isi manual.';

            $letter->update([
                'extraction_status' => ExtractionStatus::Failed,
                'extraction_error' => $friendlyError,
            ]);

            $activityLogger->log(
                action: 'ai_extraction_failed',
                module: 'incoming_letters',
                recordId: $letter->id,
                description: 'Ekstraksi AI gagal: '.$reason,
            );
        }
    }
}
