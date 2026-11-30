<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Classification;
use App\Models\LetterLevel;
use App\Models\ManuscriptType;
use App\Models\OutgoingLetter;
use App\Models\User;
use App\Services\ActivityLogger;
use App\Services\NumberingService;
use App\Services\SpreadsheetService;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class OutgoingLetterApiController extends Controller
{
    public function previewNumber(Request $request, NumberingService $numberingService): JsonResponse
    {
        Gate::authorize('create', OutgoingLetter::class);

        $validated = $request->validate([
            'manuscript_type_id' => ['required', 'exists:manuscript_types,id'],
            'letter_level_id' => ['required', 'exists:letter_levels,id'],
            'classification_id' => ['required', 'exists:classifications,id'],
            'letter_date' => ['required', 'date'],
        ]);

        $manuscriptType = ManuscriptType::query()->findOrFail((int) $validated['manuscript_type_id']);
        $letterLevel = LetterLevel::query()->findOrFail((int) $validated['letter_level_id']);
        $classification = Classification::query()->findOrFail((int) $validated['classification_id']);
        $date = CarbonImmutable::parse($validated['letter_date']);

        $preview = $numberingService->previewOutgoingNumber($manuscriptType, $letterLevel, $classification, $date);

        return response()->json([
            'success' => true,
            'message' => 'Pratinjau nomor surat keluar berhasil dibuat.',
            'data' => ['letter_number' => $preview],
            'meta' => null,
        ]);
    }

    public function export(
        Request $request,
        SpreadsheetService $spreadsheetService,
        ActivityLogger $activityLogger,
    ): BinaryFileResponse {
        Gate::authorize('viewAny', OutgoingLetter::class);

        /** @var User $user */
        $user = $request->user();
        if (! $user->hasPermission('outgoing_letters.import_export')) {
            abort(403);
        }

        $letters = OutgoingLetter::query()
            ->with(['manuscriptType', 'letterLevel', 'classification'])
            ->latest('id')
            ->get();

        $filePath = $spreadsheetService->exportOutgoingLetters($letters);

        $activityLogger->log('export', 'outgoing_letters', null, 'Mengekspor data surat keluar ke Excel.');

        return response()->download($filePath, 'surat-keluar-'.now()->format('Ymd-His').'.xlsx')->deleteFileAfterSend(true);
    }
}
