<?php

namespace App\Http\Controllers;

use App\Enums\ExtractionStatus;
use App\Enums\IncomingLetterStatus;
use App\Enums\LetterUrgency;
use App\Http\Controllers\Concerns\ResolvesPerPage;
use App\Http\Requests\StoreIncomingLetterRequest;
use App\Http\Requests\UpdateIncomingLetterRequest;
use App\Http\Requests\VerifyIncomingLetterRequest;
use App\Jobs\IndexDocumentJob;
use App\Jobs\ProcessDocumentJob;
use App\Models\IncomingLetter;
use App\Models\Sender;
use App\Models\SystemSetting;
use App\Models\User;
use App\Services\ActivityLogger;
use App\Services\NumberingService;
use App\Services\OcrService;
use App\Services\PdfInspectorService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class IncomingLetterController extends Controller
{
    use ResolvesPerPage;

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', IncomingLetter::class);

        /** @var User $user */
        $user = $request->user();
        $canViewConfidential = $user->hasPermission('incoming_letters.view_confidential');

        $search = trim($request->string('search')->toString());
        $urgency = $request->string('urgency')->toString();
        $status = $request->string('status')->toString();
        $dateFrom = $request->string('date_from')->toString();
        $dateTo = $request->string('date_to')->toString();
        $sender = trim($request->string('sender')->toString());
        $awaitingDisposition = $request->boolean('awaiting_disposition');

        // Draft surat adalah pekerjaan Sekretaris (yang membuat/memverifikasi);
        // peran lain hanya melihat surat yang sudah final.
        $canSeeDrafts = $user->hasPermission('incoming_letters.create');

        $letters = IncomingLetter::query()
            ->with('creator:id,name')
            ->withCount('dispositions')
            ->when(! $canViewConfidential, fn ($q) => $q->nonConfidential())
            ->when(! $canSeeDrafts, fn ($q) => $q->where('status', '!=', IncomingLetterStatus::Draft->value))
            ->when(
                $awaitingDisposition,
                fn ($q) => $q->where('status', IncomingLetterStatus::Final->value)->whereDoesntHave('dispositions'),
            )
            ->when($search !== '', function ($q) use ($search): void {
                $q->where(function ($sub) use ($search): void {
                    $sub->where('agenda_number', 'like', "%{$search}%")
                        ->orWhere('letter_number', 'like', "%{$search}%")
                        ->orWhere('sender', 'like', "%{$search}%")
                        ->orWhere('subject', 'like', "%{$search}%");
                });
            })
            ->when($urgency !== '', fn ($q) => $q->where('urgency', $urgency))
            ->when($status !== '', fn ($q) => $q->where('status', $status))
            ->when($sender !== '', fn ($q) => $q->where('sender', 'like', "%{$sender}%"))
            ->when($dateFrom !== '', fn ($q) => $q->whereDate('letter_date', '>=', $dateFrom))
            ->when($dateTo !== '', fn ($q) => $q->whereDate('letter_date', '<=', $dateTo))
            ->latest('id')
            ->paginate($this->resolvePerPage($request))
            ->withQueryString();

        return Inertia::render('IncomingLetters/index', [
            'letters' => $letters,
            'filters' => [
                'search' => $search,
                'urgency' => $urgency,
                'status' => $status,
                'date_from' => $dateFrom,
                'date_to' => $dateTo,
                'sender' => $sender,
                'awaiting_disposition' => $awaitingDisposition,
            ],
            'canSeeDrafts' => $canSeeDrafts,
            'urgencyOptions' => LetterUrgency::values(),
            'statusOptions' => IncomingLetterStatus::values(),
        ]);
    }

    public function create(NumberingService $numberingService, OcrService $ocrService): Response
    {
        Gate::authorize('create', IncomingLetter::class);

        return Inertia::render('IncomingLetters/create', [
            'suggestedAgendaNumber' => $numberingService->generateIncomingAgendaNumber(),
            'urgencyOptions' => LetterUrgency::values(),
            'maxFileSizeMb' => (int) config('arsify.ai.max_file_size_mb', 10),
            'maxPdfPages' => (int) (SystemSetting::getValue('ai_max_pdf_pages') ?? config('arsify.ai.max_pdf_pages', 10)),
            'senders' => Sender::query()->where('is_active', true)->orderBy('code')->get(['id', 'code', 'name']),
            'aiReadiness' => [
                'tesseract_ready' => $ocrService->isTesseractAvailable(),
                'gemini_ready' => (string) config('arsify.ai.gemini_api_key', '') !== '',
            ],
        ]);
    }

    public function store(
        StoreIncomingLetterRequest $request,
        NumberingService $numberingService,
        PdfInspectorService $pdfInspector,
        ActivityLogger $activityLogger,
    ): RedirectResponse {
        Gate::authorize('create', IncomingLetter::class);

        /** @var User $user */
        $user = $request->user();
        $validated = $request->validated();
        $mode = (string) $validated['mode'];
        $maxPdfPages = (int) (SystemSetting::getValue('ai_max_pdf_pages') ?? config('arsify.ai.max_pdf_pages', 10));

        // Mandatory backend guard: Rahasia documents cannot use AI mode.
        $blockConfidential = SystemSetting::getValue('ai_block_confidential') !== null
            ? SystemSetting::getValue('ai_block_confidential') === '1'
            : (bool) config('arsify.ai.block_confidential', true);

        if ($mode === 'ai' && $blockConfidential && in_array($validated['urgency'], [LetterUrgency::Rahasia->value, LetterUrgency::SangatRahasia->value], true)) {
            $activityLogger->log(
                action: 'ai_extraction_skipped',
                module: 'incoming_letters',
                description: 'Pemrosesan AI ditolak pada backend karena tingkat urgensi Rahasia.',
                newValues: ['reason' => 'confidential_document'],
            );

            throw ValidationException::withMessages([
                'urgency' => 'Dokumen Rahasia dilarang diproses dengan AI. Gunakan mode Input Manual.',
            ]);
        }

        $filePath = null;
        $fileName = null;
        $fileMime = null;
        $fileSize = null;

        if ($request->hasFile('file')) {
            $uploaded = $request->file('file');
            $mime = (string) $uploaded->getMimeType();

            if ($mime === 'application/pdf') {
                $pages = $pdfInspector->countPages($uploaded->getRealPath());
                if ($pages > $maxPdfPages) {
                    throw ValidationException::withMessages([
                        'file' => "Jumlah halaman PDF ({$pages}) melebihi batas maksimal {$maxPdfPages} halaman.",
                    ]);
                }
            }

            $storedPath = $uploaded->store('incoming_letters', 'local');
            $filePath = $storedPath !== false ? $storedPath : null;
            $fileName = $uploaded->getClientOriginalName();
            $fileMime = $mime;
            $fileSize = (int) $uploaded->getSize();
        }

        // Kosong = nomor otomatis, dihitung saat menyimpan (aman bila bentrok).
        $manualAgenda = ! empty($validated['agenda_number']) ? (string) $validated['agenda_number'] : null;
        $agendaNumber = static fn (): string => $manualAgenda ?? $numberingService->generateIncomingAgendaNumber();

        if ($mode === 'ai') {
            $letter = $numberingService->withUniqueNumber(fn (): IncomingLetter => IncomingLetter::query()->create([
                'agenda_number' => $agendaNumber(),
                'letter_number' => $validated['letter_number'] ?? null,
                'letter_date' => $validated['letter_date'] ?? null,
                'received_date' => $validated['received_date'] ?? now()->toDateString(),
                'sender' => $validated['sender'] ?? null,
                'sender_code' => $validated['sender_code'] ?? null,
                'subject' => $validated['subject'] ?? null,
                'urgency' => $validated['urgency'],
                'file_path' => $filePath,
                'file_name' => $fileName,
                'file_mime' => $fileMime,
                'file_size' => $fileSize,
                'status' => IncomingLetterStatus::Draft,
                'extraction_status' => ExtractionStatus::Pending,
                'created_by' => $user->id,
            ]), 'agenda_number', $manualAgenda === null);

            ProcessDocumentJob::dispatch($letter->id);

            $activityLogger->log(
                action: 'create',
                module: 'incoming_letters',
                recordId: $letter->id,
                description: "Membuat draft surat masuk {$letter->agenda_number} untuk ekstraksi AI.",
                newValues: ['mode' => 'ai', 'urgency' => $validated['urgency']],
            );

            return redirect()->route('incoming-letters.edit', $letter)
                ->with('success', 'Dokumen diunggah sebagai draft dan sedang diproses OCR + AI.');
        }

        $letter = $numberingService->withUniqueNumber(fn (): IncomingLetter => IncomingLetter::query()->create([
            'agenda_number' => $agendaNumber(),
            'letter_number' => $validated['letter_number'],
            'letter_date' => $validated['letter_date'],
            'received_date' => $validated['received_date'],
            'sender' => $validated['sender'],
            'sender_code' => $validated['sender_code'] ?? null,
            'subject' => $validated['subject'],
            'urgency' => $validated['urgency'],
            'file_path' => $filePath,
            'file_name' => $fileName,
            'file_mime' => $fileMime,
            'file_size' => $fileSize,
            'status' => IncomingLetterStatus::Final,
            'extraction_status' => ExtractionStatus::Skipped,
            'verified_by' => $user->id,
            'verified_at' => now(),
            'created_by' => $user->id,
        ]), 'agenda_number', $manualAgenda === null);

        if (in_array($validated['urgency'], [LetterUrgency::Rahasia->value, LetterUrgency::SangatRahasia->value], true)) {
            $activityLogger->log(
                action: 'ai_extraction_skipped',
                module: 'incoming_letters',
                recordId: $letter->id,
                description: 'Surat Rahasia disimpan manual tanpa pemrosesan AI.',
                newValues: ['reason' => 'confidential_document'],
            );
        }

        IndexDocumentJob::dispatch('incoming_letter', $letter->id);

        $activityLogger->log(
            action: 'create',
            module: 'incoming_letters',
            recordId: $letter->id,
            description: "Menambahkan surat masuk {$letter->agenda_number}.",
            newValues: $letter->only(['agenda_number', 'letter_number', 'sender', 'subject', 'urgency']),
        );

        return redirect()->route('incoming-letters.show', $letter)
            ->with('success', 'Surat masuk berhasil disimpan.');
    }

    public function show(IncomingLetter $incomingLetter): Response
    {
        Gate::authorize('view', $incomingLetter);

        $incomingLetter->load(['creator:id,name', 'verifier:id,name', 'dispositions.recipients.user:id,name']);

        return Inertia::render('IncomingLetters/show', [
            'letter' => $incomingLetter,
        ]);
    }

    public function edit(IncomingLetter $incomingLetter, OcrService $ocrService): Response
    {
        Gate::authorize('update', $incomingLetter);

        return Inertia::render('IncomingLetters/edit', [
            'letter' => $incomingLetter,
            'urgencyOptions' => LetterUrgency::values(),
            'maxFileSizeMb' => (int) config('arsify.ai.max_file_size_mb', 10),
            'maxPdfPages' => (int) (SystemSetting::getValue('ai_max_pdf_pages') ?? config('arsify.ai.max_pdf_pages', 10)),
            'senders' => Sender::query()->where('is_active', true)->orderBy('code')->get(['id', 'code', 'name']),
            'aiReadiness' => [
                'tesseract_ready' => $ocrService->isTesseractAvailable(),
                'gemini_ready' => (string) config('arsify.ai.gemini_api_key', '') !== '',
            ],
        ]);
    }

    public function update(
        UpdateIncomingLetterRequest $request,
        IncomingLetter $incomingLetter,
        PdfInspectorService $pdfInspector,
        ActivityLogger $activityLogger,
    ): RedirectResponse {
        Gate::authorize('update', $incomingLetter);

        $maxPdfPages = (int) (SystemSetting::getValue('ai_max_pdf_pages') ?? config('arsify.ai.max_pdf_pages', 10));

        $validated = $request->validated();

        $oldValues = $incomingLetter->only(['agenda_number', 'letter_number', 'letter_date', 'received_date', 'sender', 'subject', 'urgency']);

        if ($request->hasFile('file')) {
            $uploaded = $request->file('file');
            $mime = (string) $uploaded->getMimeType();
            if ($mime === 'application/pdf' && $pdfInspector->countPages($uploaded->getRealPath()) > $maxPdfPages) {
                throw ValidationException::withMessages([
                    'file' => "Jumlah halaman PDF melebihi batas maksimal {$maxPdfPages} halaman.",
                ]);
            }

            if ($incomingLetter->file_path !== null) {
                Storage::disk('local')->delete($incomingLetter->file_path);
            }

            $storedPath = $uploaded->store('incoming_letters', 'local');
            $incomingLetter->file_path = $storedPath !== false ? $storedPath : null;
            $incomingLetter->file_name = $uploaded->getClientOriginalName();
            $incomingLetter->file_mime = $mime;
            $incomingLetter->file_size = (int) $uploaded->getSize();
        }

        $incomingLetter->fill([
            'agenda_number' => $validated['agenda_number'],
            'letter_number' => $validated['letter_number'] ?? null,
            'letter_date' => $validated['letter_date'] ?? null,
            'received_date' => $validated['received_date'] ?? null,
            'sender' => $validated['sender'] ?? null,
            'sender_code' => $validated['sender_code'] ?? null,
            'subject' => $validated['subject'] ?? null,
            'urgency' => $validated['urgency'],
        ]);
        $incomingLetter->save();

        // Re-index asynchronously. The service drops the embedding when a letter
        // is no longer final, so this also covers de-classification.
        IndexDocumentJob::dispatch('incoming_letter', $incomingLetter->id);

        $activityLogger->log(
            action: 'update',
            module: 'incoming_letters',
            recordId: $incomingLetter->id,
            description: "Memperbarui surat masuk {$incomingLetter->agenda_number}.",
            oldValues: $oldValues,
            newValues: $incomingLetter->only(['agenda_number', 'letter_number', 'sender', 'subject', 'urgency']),
        );

        return redirect()->route('incoming-letters.show', $incomingLetter)
            ->with('success', 'Perubahan surat masuk berhasil disimpan.');
    }

    public function verify(
        VerifyIncomingLetterRequest $request,
        IncomingLetter $incomingLetter,
        NumberingService $numberingService,
        ActivityLogger $activityLogger,
    ): RedirectResponse {
        Gate::authorize('verify', $incomingLetter);

        /** @var User $user */
        $user = $request->user();

        $validated = $request->validated();

        $manualAgenda = ! empty($validated['agenda_number'])
            ? (string) $validated['agenda_number']
            : $incomingLetter->agenda_number;

        $numberingService->withUniqueNumber(fn (): bool => $incomingLetter->update([
            'agenda_number' => $manualAgenda ?? $numberingService->generateIncomingAgendaNumber(),
            'letter_number' => $validated['letter_number'],
            'letter_date' => $validated['letter_date'],
            'received_date' => $validated['received_date'],
            'sender' => $validated['sender'],
            'sender_code' => $validated['sender_code'] ?? null,
            'subject' => $validated['subject'],
            'urgency' => $validated['urgency'],
            'status' => IncomingLetterStatus::Final,
            'verified_by' => $user->id,
            'verified_at' => now(),
        ]), 'agenda_number', $manualAgenda === null);

        IndexDocumentJob::dispatch('incoming_letter', $incomingLetter->id);

        $activityLogger->log(
            action: 'verify',
            module: 'incoming_letters',
            recordId: $incomingLetter->id,
            description: "Memverifikasi draft surat masuk {$incomingLetter->agenda_number} menjadi final.",
            newValues: $incomingLetter->only(['agenda_number', 'letter_number', 'sender', 'subject', 'status']),
        );

        return redirect()->route('incoming-letters.show', $incomingLetter)
            ->with('success', 'Surat masuk berhasil diverifikasi dan disimpan sebagai final.');
    }

    public function destroy(IncomingLetter $incomingLetter, ActivityLogger $activityLogger): RedirectResponse
    {
        Gate::authorize('delete', $incomingLetter);

        $agenda = $incomingLetter->agenda_number ?? (string) $incomingLetter->id;
        $incomingLetter->delete();

        // Soft-deleted letters must disappear from semantic search too.
        IndexDocumentJob::dispatch('incoming_letter', $incomingLetter->id);

        $activityLogger->log(
            action: 'delete',
            module: 'incoming_letters',
            recordId: $incomingLetter->id,
            description: "Menghapus (soft delete) surat masuk {$agenda}.",
        );

        return redirect()->route('incoming-letters.index')
            ->with('success', 'Surat masuk berhasil dihapus.');
    }

    public function preview(IncomingLetter $incomingLetter, ActivityLogger $activityLogger): StreamedResponse
    {
        Gate::authorize('view', $incomingLetter);

        if ($incomingLetter->file_path === null || ! Storage::disk('local')->exists($incomingLetter->file_path)) {
            abort(404, 'File lampiran tidak ditemukan.');
        }

        $activityLogger->log(
            action: 'download',
            module: 'incoming_letters',
            recordId: $incomingLetter->id,
            description: "Mengakses pratinjau dokumen surat masuk {$incomingLetter->agenda_number}.",
        );

        return Storage::disk('local')->response(
            $incomingLetter->file_path,
            $incomingLetter->file_name ?? 'dokumen',
            ['Content-Disposition' => 'inline'],
        );
    }
}
