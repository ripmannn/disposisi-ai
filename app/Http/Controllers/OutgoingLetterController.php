<?php

namespace App\Http\Controllers;

use App\Models\Classification;
use App\Models\LetterLevel;
use App\Models\ManuscriptType;
use App\Models\OutgoingLetter;
use App\Models\User;
use App\Services\ActivityLogger;
use App\Services\NumberingService;
use App\Services\SemanticSearchService;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class OutgoingLetterController extends Controller
{
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', OutgoingLetter::class);

        $search = trim($request->string('search')->toString());
        $classificationId = $request->integer('classification_id');
        $manuscriptTypeId = $request->integer('manuscript_type_id');
        $dateFrom = $request->string('date_from')->toString();
        $dateTo = $request->string('date_to')->toString();

        $letters = OutgoingLetter::query()
            ->with(['manuscriptType:id,name,code', 'letterLevel:id,name,code', 'classification:id,code,name', 'creator:id,name'])
            ->when($search !== '', function ($q) use ($search): void {
                $q->where(function ($sub) use ($search): void {
                    $sub->where('letter_number', 'like', "%{$search}%")
                        ->orWhere('recipient', 'like', "%{$search}%")
                        ->orWhere('subject', 'like', "%{$search}%");
                });
            })
            ->when($classificationId > 0, fn ($q) => $q->where('classification_id', $classificationId))
            ->when($manuscriptTypeId > 0, fn ($q) => $q->where('manuscript_type_id', $manuscriptTypeId))
            ->when($dateFrom !== '', fn ($q) => $q->whereDate('letter_date', '>=', $dateFrom))
            ->when($dateTo !== '', fn ($q) => $q->whereDate('letter_date', '<=', $dateTo))
            ->latest('id')
            ->paginate(12)
            ->withQueryString();

        return Inertia::render('OutgoingLetters/Index', [
            'letters' => $letters,
            'filters' => [
                'search' => $search,
                'classification_id' => $classificationId ?: '',
                'manuscript_type_id' => $manuscriptTypeId ?: '',
                'date_from' => $dateFrom,
                'date_to' => $dateTo,
            ],
            'classifications' => Classification::query()->where('is_active', true)->orderBy('code')->get(['id', 'code', 'name']),
            'manuscriptTypes' => ManuscriptType::query()->where('is_active', true)->orderBy('name')->get(['id', 'code', 'name']),
        ]);
    }

    public function create(): Response
    {
        Gate::authorize('create', OutgoingLetter::class);

        return Inertia::render('OutgoingLetters/Create', [
            'classifications' => Classification::query()->where('is_active', true)->orderBy('code')->get(['id', 'code', 'name']),
            'manuscriptTypes' => ManuscriptType::query()->where('is_active', true)->orderBy('name')->get(['id', 'code', 'name']),
            'letterLevels' => LetterLevel::query()->where('is_active', true)->orderBy('id')->get(['id', 'code', 'name']),
        ]);
    }

    public function store(
        Request $request,
        NumberingService $numberingService,
        SemanticSearchService $semanticSearch,
        ActivityLogger $activityLogger,
    ): RedirectResponse {
        Gate::authorize('create', OutgoingLetter::class);

        /** @var User $user */
        $user = $request->user();
        $maxSizeKb = ((int) config('arsify.ai.max_file_size_mb', 10)) * 1024;

        $validated = $request->validate([
            'manuscript_type_id' => ['required', 'exists:manuscript_types,id'],
            'letter_level_id' => ['required', 'exists:letter_levels,id'],
            'classification_id' => ['required', 'exists:classifications,id'],
            'letter_date' => ['required', 'date'],
            'recipient' => ['required', 'string', 'max:255'],
            'subject' => ['required', 'string', 'max:255'],
            'notes' => ['nullable', 'string'],
            'file' => ['nullable', 'file', 'mimes:pdf,doc,docx,jpg,jpeg,png', 'max:'.$maxSizeKb],
        ]);

        $manuscriptType = ManuscriptType::query()->findOrFail((int) $validated['manuscript_type_id']);
        $letterLevel = LetterLevel::query()->findOrFail((int) $validated['letter_level_id']);
        $classification = Classification::query()->findOrFail((int) $validated['classification_id']);
        $letterDate = CarbonImmutable::parse($validated['letter_date']);

        $letterNumber = $numberingService->allocateOutgoingNumber(
            $manuscriptType,
            $letterLevel,
            $classification,
            $letterDate,
        );

        $filePath = null;
        $fileName = null;
        if ($request->hasFile('file')) {
            $uploaded = $request->file('file');
            $storedPath = $uploaded->store('outgoing_letters', 'local');
            $filePath = $storedPath !== false ? $storedPath : null;
            $fileName = $uploaded->getClientOriginalName();
        }

        $letter = OutgoingLetter::query()->create([
            'letter_number' => $letterNumber,
            'manuscript_type_id' => $manuscriptType->id,
            'letter_level_id' => $letterLevel->id,
            'classification_id' => $classification->id,
            'letter_date' => $letterDate->toDateString(),
            'recipient' => $validated['recipient'],
            'subject' => $validated['subject'],
            'notes' => $validated['notes'] ?? null,
            'file_path' => $filePath,
            'file_name' => $fileName,
            'created_by' => $user->id,
        ]);

        $semanticSearch->indexOutgoingLetter($letter);

        $activityLogger->log(
            action: 'create',
            module: 'outgoing_letters',
            recordId: $letter->id,
            description: "Membuat surat keluar dengan nomor {$letterNumber}.",
            newValues: $letter->only(['letter_number', 'recipient', 'subject', 'letter_date']),
        );

        return redirect()->route('outgoing-letters.show', $letter)
            ->with('success', "Surat keluar berhasil dibuat dengan nomor {$letterNumber}.");
    }

    public function show(OutgoingLetter $outgoingLetter): Response
    {
        Gate::authorize('view', $outgoingLetter);

        $outgoingLetter->load(['manuscriptType', 'letterLevel', 'classification', 'creator:id,name']);

        return Inertia::render('OutgoingLetters/Show', [
            'letter' => $outgoingLetter,
        ]);
    }

    public function edit(OutgoingLetter $outgoingLetter): Response
    {
        Gate::authorize('update', $outgoingLetter);

        $outgoingLetter->load(['manuscriptType', 'letterLevel', 'classification']);

        return Inertia::render('OutgoingLetters/Edit', [
            'letter' => $outgoingLetter,
            'classifications' => Classification::query()->where('is_active', true)->orderBy('code')->get(['id', 'code', 'name']),
            'manuscriptTypes' => ManuscriptType::query()->where('is_active', true)->orderBy('name')->get(['id', 'code', 'name']),
            'letterLevels' => LetterLevel::query()->where('is_active', true)->orderBy('id')->get(['id', 'code', 'name']),
        ]);
    }

    public function update(
        Request $request,
        OutgoingLetter $outgoingLetter,
        SemanticSearchService $semanticSearch,
        ActivityLogger $activityLogger,
    ): RedirectResponse {
        Gate::authorize('update', $outgoingLetter);

        $maxSizeKb = ((int) config('arsify.ai.max_file_size_mb', 10)) * 1024;

        $validated = $request->validate([
            'letter_number' => [
                'required',
                'string',
                'max:150',
                Rule::unique('outgoing_letters', 'letter_number')->ignore($outgoingLetter->id),
            ],
            'letter_date' => ['required', 'date'],
            'recipient' => ['required', 'string', 'max:255'],
            'subject' => ['required', 'string', 'max:255'],
            'notes' => ['nullable', 'string'],
            'file' => ['nullable', 'file', 'mimes:pdf,doc,docx,jpg,jpeg,png', 'max:'.$maxSizeKb],
        ]);

        $oldValues = $outgoingLetter->only(['letter_number', 'letter_date', 'recipient', 'subject', 'notes']);

        if ($request->hasFile('file')) {
            if ($outgoingLetter->file_path !== null) {
                Storage::disk('local')->delete($outgoingLetter->file_path);
            }
            $uploaded = $request->file('file');
            $storedPath = $uploaded->store('outgoing_letters', 'local');
            $outgoingLetter->file_path = $storedPath !== false ? $storedPath : null;
            $outgoingLetter->file_name = $uploaded->getClientOriginalName();
        }

        $outgoingLetter->fill($validated);
        $outgoingLetter->save();

        $semanticSearch->indexOutgoingLetter($outgoingLetter);

        $activityLogger->log(
            action: 'update',
            module: 'outgoing_letters',
            recordId: $outgoingLetter->id,
            description: "Memperbarui surat keluar {$outgoingLetter->letter_number}.",
            oldValues: $oldValues,
            newValues: $validated,
        );

        return redirect()->route('outgoing-letters.show', $outgoingLetter)
            ->with('success', 'Surat keluar berhasil diperbarui.');
    }

    public function destroy(OutgoingLetter $outgoingLetter, ActivityLogger $activityLogger): RedirectResponse
    {
        Gate::authorize('delete', $outgoingLetter);

        $number = $outgoingLetter->letter_number;
        $outgoingLetter->delete();

        $activityLogger->log(
            action: 'delete',
            module: 'outgoing_letters',
            recordId: $outgoingLetter->id,
            description: "Menghapus surat keluar {$number}.",
        );

        return redirect()->route('outgoing-letters.index')
            ->with('success', 'Surat keluar berhasil dihapus.');
    }

    public function preview(OutgoingLetter $outgoingLetter): StreamedResponse
    {
        Gate::authorize('view', $outgoingLetter);

        if ($outgoingLetter->file_path === null || ! Storage::disk('local')->exists($outgoingLetter->file_path)) {
            abort(404, 'File lampiran tidak ditemukan.');
        }

        return Storage::disk('local')->response(
            $outgoingLetter->file_path,
            $outgoingLetter->file_name ?? 'surat-keluar',
            ['Content-Disposition' => 'inline'],
        );
    }
}
