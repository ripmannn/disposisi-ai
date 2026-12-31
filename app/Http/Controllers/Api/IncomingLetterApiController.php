<?php

namespace App\Http\Controllers\Api;

use App\Enums\ExtractionStatus;
use App\Enums\IncomingLetterStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\ImportIncomingLettersRequest;
use App\Jobs\IndexDocumentJob;
use App\Jobs\ProcessDocumentJob;
use App\Models\IncomingLetter;
use App\Models\SystemSetting;
use App\Models\User;
use App\Services\ActivityLogger;
use App\Services\NumberingService;
use App\Services\SpreadsheetService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class IncomingLetterApiController extends Controller
{
    public function aiExtract(Request $request, IncomingLetter $incomingLetter, ActivityLogger $activityLogger): JsonResponse
    {
        Gate::authorize('update', $incomingLetter);

        $blockConfidential = SystemSetting::getValue('ai_block_confidential') !== null
            ? SystemSetting::getValue('ai_block_confidential') === '1'
            : (bool) config('arsify.ai.block_confidential', true);

        if ($blockConfidential && $incomingLetter->isConfidential()) {
            $incomingLetter->update([
                'extraction_status' => ExtractionStatus::Skipped,
                'extraction_error' => 'Dokumen Rahasia dilarang dikirim ke Gemini AI.',
            ]);

            $activityLogger->log(
                action: 'ai_extraction_skipped',
                module: 'incoming_letters',
                recordId: $incomingLetter->id,
                description: 'Trigger ulang AI ditolak untuk dokumen Rahasia.',
                newValues: ['reason' => 'confidential_document'],
            );

            return response()->json([
                'success' => false,
                'message' => 'Dokumen Rahasia dilarang diproses oleh AI. Silakan isi form secara manual.',
                'data' => $incomingLetter->fresh(),
                'meta' => null,
            ], 422);
        }

        if ($incomingLetter->file_path === null) {
            return response()->json([
                'success' => false,
                'message' => 'Surat ini tidak memiliki file lampiran untuk diekstrak.',
                'data' => null,
                'meta' => null,
            ], 422);
        }

        $incomingLetter->update([
            'extraction_status' => ExtractionStatus::Pending,
            'extraction_error' => null,
        ]);

        $runSync = $request->boolean('sync', true);
        if ($runSync) {
            ProcessDocumentJob::dispatchSync($incomingLetter->id);
            $fresh = $incomingLetter->fresh();
            $succeeded = $fresh !== null && $fresh->extraction_status === ExtractionStatus::Success;

            return response()->json([
                'success' => $succeeded,
                'message' => $succeeded
                    ? 'Ekstraksi dokumen AI selesai.'
                    : ($fresh !== null ? ($fresh->extraction_error ?? 'Ekstraksi dokumen AI gagal.') : 'Ekstraksi dokumen AI gagal.'),
                'data' => $fresh,
                'meta' => null,
            ], $succeeded ? 200 : 422);
        }

        ProcessDocumentJob::dispatch($incomingLetter->id);

        return response()->json([
            'success' => true,
            'message' => 'Ekstraksi dokumen AI dijadwalkan ulang.',
            'data' => $incomingLetter->fresh(),
            'meta' => null,
        ]);
    }

    public function export(
        Request $request,
        SpreadsheetService $spreadsheetService,
        ActivityLogger $activityLogger,
    ): BinaryFileResponse {
        Gate::authorize('viewAny', IncomingLetter::class);

        /** @var User $user */
        $user = $request->user();
        if (! $user->hasPermission('incoming_letters.import_export')) {
            abort(403);
        }

        $canViewConfidential = $user->hasPermission('incoming_letters.view_confidential');
        $letters = IncomingLetter::query()
            ->when(! $canViewConfidential, fn ($q) => $q->nonConfidential())
            ->latest('id')
            ->get();

        $filePath = $spreadsheetService->exportIncomingLetters($letters);

        $activityLogger->log('export', 'incoming_letters', null, 'Mengekspor data surat masuk ke Excel.');

        return response()->download($filePath, 'surat-masuk-'.now()->format('Ymd-His').'.xlsx')->deleteFileAfterSend(true);
    }

    public function import(
        ImportIncomingLettersRequest $request,
        SpreadsheetService $spreadsheetService,
        NumberingService $numberingService,
        ActivityLogger $activityLogger,
    ): JsonResponse {
        Gate::authorize('create', IncomingLetter::class);

        /** @var User $user */
        $user = $request->user();
        if (! $user->hasPermission('incoming_letters.import_export')) {
            abort(403);
        }

        $uploaded = $request->file('file');
        $parsed = $spreadsheetService->parseIncomingImport(
            $uploaded->getRealPath(),
            $uploaded->getClientOriginalExtension(),
        );

        // Semua baris dalam satu transaksi: bila satu baris gagal disimpan,
        // tidak ada data setengah jadi. Nomor agenda tiap baris memakai
        // withUniqueNumber agar aman bila ada yang menyimpan bersamaan.
        $letterIds = DB::transaction(function () use ($parsed, $numberingService, $user): array {
            $ids = [];
            foreach ($parsed['rows'] as $row) {
                $ids[] = $numberingService->withUniqueNumber(fn (): IncomingLetter => IncomingLetter::query()->create([
                    'agenda_number' => $numberingService->generateIncomingAgendaNumber(),
                    'letter_number' => $row['letter_number'] ?: null,
                    'letter_date' => $row['letter_date'],
                    'received_date' => $row['received_date'],
                    'sender' => $row['sender'],
                    'subject' => $row['subject'],
                    'urgency' => $row['urgency'],
                    'status' => IncomingLetterStatus::Final,
                    'extraction_status' => ExtractionStatus::Skipped,
                    'verified_by' => $user->id,
                    'verified_at' => now(),
                    'created_by' => $user->id,
                ]), 'file')->id;
            }

            return $ids;
        });

        foreach ($letterIds as $letterId) {
            IndexDocumentJob::dispatch('incoming_letter', $letterId);
        }
        $imported = count($letterIds);

        $activityLogger->log(
            action: 'import',
            module: 'incoming_letters',
            description: "Mengimpor {$imported} data surat masuk.",
            newValues: ['imported' => $imported, 'errors' => $parsed['errors']],
        );

        return response()->json([
            'success' => true,
            'message' => "{$imported} surat masuk berhasil diimpor.",
            'data' => [
                'imported' => $imported,
                'errors' => $parsed['errors'],
            ],
            'meta' => null,
        ]);
    }
}
