<?php

namespace App\Http\Controllers;

use App\Enums\DispositionStatus;
use App\Enums\IncomingLetterStatus;
use App\Enums\LetterUrgency;
use App\Models\Disposition;
use App\Models\DispositionRecipient;
use App\Models\IncomingLetter;
use App\Models\SystemSetting;
use App\Models\User;
use App\Services\ActivityLogger;
use App\Services\NumberingService;
use App\Services\SemanticSearchService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class DispositionController extends Controller
{
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Disposition::class);

        /** @var User $user */
        $user = $request->user();
        $search = trim($request->string('search')->toString());
        $status = $request->string('status')->toString();

        $dispositions = Disposition::query()
            ->with([
                'incomingLetter:id,agenda_number,letter_number,sender,subject,urgency,letter_date',
                'recipients.user:id,name,position',
                'creator:id,name',
            ])
            ->when(
                $user->hasRole('pegawai') && ! $user->hasPermission('dispositions.create'),
                fn ($q) => $q->whereHas('recipients', fn ($rq) => $rq->where('user_id', $user->id)),
            )
            ->when($status !== '', fn ($q) => $q->where('status', $status))
            ->when($search !== '', function ($q) use ($search): void {
                $q->where(function ($sub) use ($search): void {
                    $sub->where('disposition_number', 'like', "%{$search}%")
                        ->orWhere('instruction', 'like', "%{$search}%")
                        ->orWhereHas('incomingLetter', function ($lq) use ($search): void {
                            $lq->where('letter_number', 'like', "%{$search}%")
                                ->orWhere('sender', 'like', "%{$search}%")
                                ->orWhere('subject', 'like', "%{$search}%");
                        });
                });
            })
            ->latest('id')
            ->paginate(12)
            ->withQueryString();

        return Inertia::render('Dispositions/Index', [
            'dispositions' => $dispositions,
            'filters' => [
                'search' => $search,
                'status' => $status,
            ],
            'statusOptions' => DispositionStatus::values(),
        ]);
    }

    public function create(Request $request): Response
    {
        Gate::authorize('create', Disposition::class);

        /** @var User $user */
        $user = $request->user();
        $canViewConfidential = $user->hasPermission('incoming_letters.view_confidential');

        // Only final incoming letters can be dispositioned.
        $finalLetters = IncomingLetter::query()
            ->where('status', IncomingLetterStatus::Final->value)
            ->when(! $canViewConfidential, fn ($q) => $q->where('urgency', '!=', LetterUrgency::Rahasia->value))
            ->latest('id')
            ->get(['id', 'agenda_number', 'letter_number', 'sender', 'subject', 'urgency', 'letter_date']);

        $employees = User::query()
            ->ketuaTeams()
            ->get(['id', 'name', 'position', 'unit']);

        return Inertia::render('Dispositions/Create', [
            'incomingLetters' => $finalLetters,
            'employees' => $employees,
            'selectedLetterId' => $request->integer('incoming_letter_id') ?: null,
            'dispositionActions' => collect(Disposition::STANDARD_ACTIONS)
                ->map(static fn (string $label, int $num): array => ['number' => $num, 'label' => $label])
                ->values()
                ->all(),
        ]);
    }

    public function store(
        Request $request,
        NumberingService $numberingService,
        SemanticSearchService $semanticSearch,
        ActivityLogger $activityLogger,
    ): RedirectResponse {
        Gate::authorize('create', Disposition::class);

        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'incoming_letter_id' => ['required', 'exists:incoming_letters,id'],
            'instruction' => ['required', 'string', 'max:2000'],
            'actions' => ['nullable', 'array'],
            'actions.*' => ['integer', 'min:1', 'max:20'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'attachment_info' => ['nullable', 'string', 'max:255'],
            'due_date' => ['nullable', 'date'],
            'recipient_ids' => ['required', 'array', 'min:1'],
            'recipient_ids.*' => ['integer', 'exists:users,id'],
        ]);

        $letter = IncomingLetter::query()->findOrFail((int) $validated['incoming_letter_id']);
        if ($letter->status !== IncomingLetterStatus::Final) {
            throw ValidationException::withMessages([
                'incoming_letter_id' => 'Surat masuk berstatus draft belum diverifikasi dan tidak dapat didisposisi.',
            ]);
        }

        $actions = isset($validated['actions'])
            ? array_values(array_unique(array_map('intval', $validated['actions'])))
            : [];
        sort($actions);

        $disposition = Disposition::query()->create([
            'incoming_letter_id' => $letter->id,
            'disposition_number' => $numberingService->generateDispositionNumber(),
            'instruction' => $validated['instruction'],
            'actions' => $actions,
            'notes' => $validated['notes'] ?? null,
            'attachment_info' => $validated['attachment_info'] ?? null,
            'due_date' => $validated['due_date'] ?? null,
            'status' => DispositionStatus::Pending,
            'created_by' => $user->id,
        ]);

        foreach (array_unique($validated['recipient_ids']) as $recipientId) {
            DispositionRecipient::query()->create([
                'disposition_id' => $disposition->id,
                'user_id' => $recipientId,
                'status' => DispositionStatus::Pending,
            ]);
        }

        $semanticSearch->indexDisposition($disposition);

        $activityLogger->log(
            action: 'create',
            module: 'dispositions',
            recordId: $disposition->id,
            description: "Membuat disposisi {$disposition->disposition_number} untuk surat {$letter->agenda_number}.",
            newValues: ['disposition_number' => $disposition->disposition_number, 'recipient_ids' => $validated['recipient_ids']],
        );

        return redirect()->route('dispositions.show', $disposition)
            ->with('success', 'Disposisi berhasil dibuat.');
    }

    public function show(Disposition $disposition): Response
    {
        Gate::authorize('view', $disposition);

        $disposition->load([
            'incomingLetter',
            'recipients.user:id,name,position,unit',
            'creator:id,name,position',
        ]);

        $rosterUsers = User::query()
            ->ketuaTeams()
            ->get(['id', 'name', 'position', 'unit']);

        return Inertia::render('Dispositions/Show', [
            'disposition' => $disposition,
            'statusOptions' => DispositionStatus::values(),
            'dispositionActions' => collect(Disposition::STANDARD_ACTIONS)
                ->map(static fn (string $label, int $num): array => ['number' => $num, 'label' => $label])
                ->values()
                ->all(),
            'rosterUsers' => $rosterUsers,
            'templateHeader' => [
                'institution_name' => SystemSetting::getValue('institution_name', (string) config('arsify.disposition.institution_name')) ?: 'BADAN PUSAT STATISTIK',
                'unit_name' => SystemSetting::getValue('unit_name', (string) config('arsify.disposition.unit_name')) ?: 'SEKRETARIAT UTAMA',
                'title' => SystemSetting::getValue('disposition_header_title', 'LEMBAR DISPOSISI') ?: 'LEMBAR DISPOSISI',
            ],
        ]);
    }

    public function edit(Request $request, Disposition $disposition): Response
    {
        Gate::authorize('update', $disposition);

        /** @var User $user */
        $user = $request->user();
        $canViewConfidential = $user->hasPermission('incoming_letters.view_confidential');

        $disposition->load(['incomingLetter', 'recipients:id,disposition_id,user_id']);

        $finalLetters = IncomingLetter::query()
            ->where('status', IncomingLetterStatus::Final->value)
            ->when(! $canViewConfidential, fn ($q) => $q->where('urgency', '!=', LetterUrgency::Rahasia->value))
            ->latest('id')
            ->get(['id', 'agenda_number', 'letter_number', 'sender', 'subject', 'urgency', 'letter_date']);

        $employees = User::query()
            ->ketuaTeams()
            ->get(['id', 'name', 'position', 'unit']);

        return Inertia::render('Dispositions/Edit', [
            'disposition' => [
                'id' => $disposition->id,
                'incoming_letter_id' => $disposition->incoming_letter_id,
                'disposition_number' => $disposition->disposition_number,
                'instruction' => $disposition->instruction,
                'actions' => $disposition->actions ?? [],
                'notes' => $disposition->notes,
                'attachment_info' => $disposition->attachment_info,
                'due_date' => $disposition->due_date?->format('Y-m-d'),
                'status' => $disposition->status->value,
                'recipient_ids' => $disposition->recipients->pluck('user_id')->values()->all(),
            ],
            'incomingLetters' => $finalLetters,
            'employees' => $employees,
            'statusOptions' => DispositionStatus::values(),
            'dispositionActions' => collect(Disposition::STANDARD_ACTIONS)
                ->map(static fn (string $label, int $num): array => ['number' => $num, 'label' => $label])
                ->values()
                ->all(),
        ]);
    }

    public function update(
        Request $request,
        Disposition $disposition,
        SemanticSearchService $semanticSearch,
        ActivityLogger $activityLogger,
    ): RedirectResponse {
        Gate::authorize('update', $disposition);

        $validated = $request->validate([
            'incoming_letter_id' => ['required', 'exists:incoming_letters,id'],
            'instruction' => ['required', 'string', 'max:2000'],
            'actions' => ['nullable', 'array'],
            'actions.*' => ['integer', 'min:1', 'max:20'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'attachment_info' => ['nullable', 'string', 'max:255'],
            'due_date' => ['nullable', 'date'],
            'status' => ['required', Rule::in(DispositionStatus::values())],
            'recipient_ids' => ['required', 'array', 'min:1'],
            'recipient_ids.*' => ['integer', 'exists:users,id'],
        ]);

        $letter = IncomingLetter::query()->findOrFail((int) $validated['incoming_letter_id']);
        if ($letter->status !== IncomingLetterStatus::Final) {
            throw ValidationException::withMessages([
                'incoming_letter_id' => 'Surat masuk berstatus draft belum diverifikasi dan tidak dapat didisposisi.',
            ]);
        }

        $oldValues = $disposition->only(['incoming_letter_id', 'instruction', 'actions', 'notes', 'attachment_info', 'status']);

        $actions = isset($validated['actions'])
            ? array_values(array_unique(array_map('intval', $validated['actions'])))
            : [];
        sort($actions);

        if ($disposition->document_path !== null && Storage::disk('local')->exists($disposition->document_path)) {
            Storage::disk('local')->delete($disposition->document_path);
        }

        $disposition->update([
            'incoming_letter_id' => $letter->id,
            'instruction' => $validated['instruction'],
            'actions' => $actions,
            'notes' => $validated['notes'] ?? null,
            'attachment_info' => $validated['attachment_info'] ?? null,
            'due_date' => $validated['due_date'] ?? null,
            'status' => $validated['status'],
            'document_path' => null,
        ]);

        $desiredIds = array_values(array_unique(array_map('intval', $validated['recipient_ids'])));
        $disposition->recipients()->whereNotIn('user_id', $desiredIds)->delete();
        $existingIds = $disposition->recipients()->pluck('user_id')->map('intval')->all();

        foreach ($desiredIds as $recipientId) {
            if (! in_array($recipientId, $existingIds, true)) {
                DispositionRecipient::query()->create([
                    'disposition_id' => $disposition->id,
                    'user_id' => $recipientId,
                    'status' => DispositionStatus::Pending,
                ]);
            }
        }

        $semanticSearch->indexDisposition($disposition);

        $activityLogger->log(
            action: 'update',
            module: 'dispositions',
            recordId: $disposition->id,
            description: "Memperbarui disposisi {$disposition->disposition_number}.",
            oldValues: $oldValues,
            newValues: $disposition->only(['incoming_letter_id', 'instruction', 'actions', 'status']),
        );

        return redirect()->route('dispositions.show', $disposition)
            ->with('success', 'Disposisi berhasil diperbarui.');
    }

    public function updateStatus(
        Request $request,
        Disposition $disposition,
        SemanticSearchService $semanticSearch,
        ActivityLogger $activityLogger,
    ): RedirectResponse {
        Gate::authorize('respond', $disposition);

        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'status' => ['required', Rule::in(DispositionStatus::values())],
            'response_notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $recipient = $disposition->recipients()->where('user_id', $user->id)->first();
        if ($recipient !== null) {
            $recipient->update([
                'status' => $validated['status'],
                'response_notes' => $validated['response_notes'] ?? $recipient->response_notes,
                'completed_at' => $validated['status'] === DispositionStatus::Completed->value ? now() : null,
            ]);
        }

        // Update overall disposition status based on recipients or direct admin update.
        if ($user->hasPermission('dispositions.update')) {
            $disposition->update(['status' => $validated['status']]);
        } else {
            $allCompleted = $disposition->recipients()
                ->where('status', '!=', DispositionStatus::Completed->value)
                ->doesntExist();
            $disposition->update([
                'status' => $allCompleted ? DispositionStatus::Completed : DispositionStatus::InProgress,
            ]);
        }

        $semanticSearch->indexDisposition($disposition);

        $activityLogger->log(
            action: 'update',
            module: 'dispositions',
            recordId: $disposition->id,
            description: "Memperbarui tindak lanjut disposisi {$disposition->disposition_number} menjadi {$validated['status']}.",
            newValues: $validated,
        );

        return back()->with('success', 'Status tindak lanjut disposisi berhasil diperbarui.');
    }

    public function destroy(Disposition $disposition, ActivityLogger $activityLogger): RedirectResponse
    {
        Gate::authorize('delete', $disposition);

        $number = $disposition->disposition_number;
        $disposition->delete();

        $activityLogger->log(
            action: 'delete',
            module: 'dispositions',
            recordId: $disposition->id,
            description: "Menghapus disposisi {$number}.",
        );

        return redirect()->route('dispositions.index')
            ->with('success', 'Disposisi berhasil dihapus.');
    }
}
