<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Disposition;
use App\Services\ActivityLogger;
use App\Services\DispositionDocumentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class DispositionApiController extends Controller
{
    public function generateDocx(
        Disposition $disposition,
        DispositionDocumentService $documentService,
        ActivityLogger $activityLogger,
    ): JsonResponse {
        Gate::authorize('generateDocx', $disposition);

        $path = $documentService->generateDocx($disposition);

        $activityLogger->log(
            action: 'generate',
            module: 'dispositions',
            recordId: $disposition->id,
            description: "Generate lembar disposisi DOCX {$disposition->disposition_number}.",
        );

        return response()->json([
            'success' => true,
            'message' => 'Lembar disposisi DOCX berhasil dibuat.',
            'data' => [
                'document_path' => $path,
                'download_url' => route('api.dispositions.download', $disposition),
            ],
            'meta' => null,
        ]);
    }

    public function downloadDocx(
        Disposition $disposition,
        DispositionDocumentService $documentService,
        ActivityLogger $activityLogger,
    ): BinaryFileResponse {
        Gate::authorize('generateDocx', $disposition);

        if ($disposition->document_path === null || ! Storage::disk('local')->exists($disposition->document_path)) {
            $documentService->generateDocx($disposition);
            $disposition->refresh();
        }

        $absolutePath = Storage::disk('local')->path((string) $disposition->document_path);

        $activityLogger->log(
            action: 'download',
            module: 'dispositions',
            recordId: $disposition->id,
            description: "Mengunduh lembar disposisi {$disposition->disposition_number}.",
        );

        return response()->download($absolutePath, $disposition->disposition_number.'.docx');
    }
}
