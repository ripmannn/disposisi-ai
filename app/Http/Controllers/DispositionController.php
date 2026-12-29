<?php

namespace App\Http\Controllers;

use App\Enums\DispositionStage;
use App\Enums\DispositionStatus;
use App\Enums\IncomingLetterStatus;
use App\Http\Controllers\Concerns\ResolvesPerPage;
use App\Http\Requests\StoreDispositionRequest;
use App\Http\Requests\TransitionDispositionRequest;
use App\Http\Requests\UpdateDispositionRequest;
use App\Jobs\IndexDocumentJob;
use App\Models\Disposition;
use App\Models\DispositionRecipient;
use App\Models\ForwardRosterEntry;
use App\Models\IncomingLetter;
use App\Models\SystemSetting;
use App\Models\User;
use App\Notifications\DispositionAssignedNotification;
use App\Notifications\DispositionAwaitingForwardNotification;
use App\Notifications\DispositionCompletedNotification;
use App\Services\ActivityLogger;
use App\Services\ForwardRosterService;
use App\Services\NumberingService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class DispositionController extends Controller
{
    use ResolvesPerPage;

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Disposition::class);

        /** @var User $user */
        $user = $request->user();
        $search = trim($request->string('search')->toString());
        $stage = $request->string('stage')->toString();
        $team = $request->string('team')->toString();
        $actionOnly = $request->boolean('action');
        $seesEvery = $this->seesEveryDisposition($user);

        $dispositions = Disposition::query()
            ->with([
                'incomingLetter:id,agenda_number,letter_number,sender,subject,urgency,letter_date,received_date',
                'recipients.user:id,name,position',
                'creator:id,name',
            ])
            ->when(
                ! $seesEvery,
                fn ($q) => $q->whereHas('recipients', fn ($rq) => $rq->where('user_id', $user->id)),
            )
            ->when($stage !== '', fn ($q) => $q->where('stage', $stage))
            ->when($actionOnly, fn ($q) => $this->scopeAwaitingAction($q, $user))
            ->when(
                $seesEvery && $team !== '',
                fn ($q) => $q->whereJsonContains('forward_entry_ids', (int) $team),
            )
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
            ->paginate($this->resolvePerPage($request))
            ->withQueryString()
            ->through(function (Disposition $disposition) use ($user): Disposition {
                $disposition->setAttribute('needs_my_action', $this->needsActionFrom($disposition, $user));

                return $disposition;
            });

        return Inertia::render('Dispositions/index', [
            'dispositions' => $dispositions,
            'filters' => [
                'search' => $search,
                'stage' => $stage,
                'team' => $team,
                'action' => $actionOnly,
            ],
            'actionCount' => $this->scopeAwaitingAction(Disposition::query(), $user)->count(),
            'stageOptions' => $this->stageOptions(),
            'teamOptions' => $this->teamOptions(),
            'canSeeAll' => $seesEvery,
            'tabMode' => $user->hasRole('ketua_tim') || $user->hasRole('pegawai')
                ? 'acc'
                : 'disposisi',
            'teamSummary' => $seesEvery && $team === '' ? $this->teamSummary() : [],
            'disposableLetters' => $this->disposableLetters($user),
        ]);
    }

    public function create(Request $request, ForwardRosterService $forwardRoster): Response
    {
        Gate::authorize('create', Disposition::class);

        /** @var User $user */
        $user = $request->user();
        $canViewConfidential = $user->hasPermission('incoming_letters.view_confidential');

        // Only final incoming letters can be dispositioned.
        $finalLetters = IncomingLetter::query()
            ->where('status', IncomingLetterStatus::Final->value)
            ->when(! $canViewConfidential, fn ($q) => $q->nonConfidential())
            ->latest('id')
            ->get(['id', 'agenda_number', 'letter_number', 'sender', 'subject', 'urgency', 'letter_date', 'received_date', 'file_name']);

        return Inertia::render('Dispositions/create', [
            'incomingLetters' => $finalLetters,
            'forwardRoster' => $forwardRoster->options(),
            'selectedLetterId' => $request->integer('incoming_letter_id') ?: null,
            'dispositionActions' => $this->actionOptions(),
            'templateHeader' => $this->templateHeader(),
        ]);
    }

    public function store(
        StoreDispositionRequest $request,
        ForwardRosterService $forwardRoster,
        NumberingService $numberingService,
        ActivityLogger $activityLogger,
    ): RedirectResponse {
        Gate::authorize('create', Disposition::class);

        /** @var User $user */
        $user = $request->user();

        $validated = $request->validated();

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

        $forwardEntryIds = array_values(array_unique(array_map('intval', $validated['forward_entry_ids'])));

        // Kepala Biro records the disposal here; the Sekretaris forwards it to the
        // selected teams later, so recipients are created in forward(), not now.
        $disposition = $numberingService->withUniqueNumber(fn (): Disposition => Disposition::query()->create([
            'incoming_letter_id' => $letter->id,
            'disposition_number' => $numberingService->generateDispositionNumber(),
            'instruction' => $validated['instruction'] ?? '',
            'actions' => $actions,
            'forward_entry_ids' => $forwardEntryIds,
            'notes' => $validated['notes'] ?? null,
            'attachment_info' => $validated['attachment_info'] ?? null,
            'due_date' => $validated['due_date'] ?? null,
            'status' => DispositionStatus::Pending,
            'stage' => DispositionStage::AwaitingSecretary,
            'created_by' => $user->id,
        ]), 'disposition_number');

        $this->notifySecretaries($disposition);

        IndexDocumentJob::dispatch('disposition', $disposition->id);

        $activityLogger->log(
            action: 'create',
            module: 'dispositions',
            recordId: $disposition->id,
            description: "Membuat disposisi {$disposition->disposition_number} untuk surat {$letter->agenda_number}.",
            newValues: ['disposition_number' => $disposition->disposition_number, 'forward_entry_ids' => $forwardEntryIds],
        );

        return redirect()->route('dispositions.show', $disposition)
            ->with('success', 'Disposisi berhasil dibuat dan menunggu diteruskan Sekretaris.');
    }

    public function show(Disposition $disposition, ForwardRosterService $forwardRoster): Response
    {
        Gate::authorize('view', $disposition);

        $disposition->load([
            'incomingLetter',
            'recipients.user:id,name,position,unit',
            'creator:id,name,position',
        ]);

        /** @var User $user */
        $user = request()->user();

        return Inertia::render('Dispositions/show', [
            'disposition' => $disposition,
            'dispositionActions' => $this->actionOptions(),
            'forwardRoster' => $forwardRoster->options($disposition->forward_entry_ids ?? []),
            'templateHeader' => $this->templateHeader(),
            'nextActionId' => $this->scopeAwaitingAction(Disposition::query(), $user)
                ->whereKeyNot($disposition->id)
                ->latest('id')
                ->value('id'),
            'abilities' => [
                'submitToChief' => $user->can('submitToChief', $disposition),
                'approveByChief' => $user->can('approveByChief', $disposition),
                'forward' => $user->can('forward', $disposition),
                'accept' => $user->can('accept', $disposition),
                'revert' => $user->can('revert', $disposition),
            ],
        ]);
    }

    public function edit(Request $request, Disposition $disposition, ForwardRosterService $forwardRoster): Response
    {
        Gate::authorize('update', $disposition);

        // Surat terkait dikunci saat edit, jadi cukup kirim surat milik
        // disposisi ini (tanpa daftar pilihan surat).
        $disposition->load(['incomingLetter']);

        $forwardEntryIds = $disposition->forward_entry_ids ?? [];

        return Inertia::render('Dispositions/edit', [
            'disposition' => [
                'id' => $disposition->id,
                'incoming_letter_id' => $disposition->incoming_letter_id,
                'incoming_letter' => $disposition->incomingLetter?->only([
                    'id', 'agenda_number', 'letter_number', 'sender', 'subject',
                    'urgency', 'letter_date', 'received_date', 'file_name',
                ]),
                'disposition_number' => $disposition->disposition_number,
                'instruction' => $disposition->instruction,
                'actions' => $disposition->actions ?? [],
                'forward_entry_ids' => $forwardEntryIds,
                'notes' => $disposition->notes,
                'attachment_info' => $disposition->attachment_info,
                'due_date' => $disposition->due_date?->format('Y-m-d'),
                'status' => $disposition->status->value,
                'stage' => $disposition->stage->value,
            ],
            'forwardRoster' => $forwardRoster->options($forwardEntryIds),
            'stageLabel' => $disposition->stage->label(),
            'dispositionActions' => $this->actionOptions(),
            'templateHeader' => $this->templateHeader(),
        ]);
    }

    public function update(
        UpdateDispositionRequest $request,
        Disposition $disposition,
        ForwardRosterService $forwardRoster,
        ActivityLogger $activityLogger,
    ): RedirectResponse {
        Gate::authorize('update', $disposition);

        $validated = $request->validated();

        // Surat terkait tidak bisa diganti saat edit (sama seperti membuat
        // disposisi dari baris surat): nomor disposisi & lembarnya sudah melekat
        // pada surat ini. Ganti surat = hapus lalu buat disposisi baru.
        $letter = $disposition->incomingLetter()->firstOrFail();

        $oldValues = $disposition->only(['incoming_letter_id', 'instruction', 'actions', 'forward_entry_ids', 'notes', 'attachment_info', 'status', 'stage']);

        $actions = isset($validated['actions'])
            ? array_values(array_unique(array_map('intval', $validated['actions'])))
            : [];
        sort($actions);

        $forwardEntryIds = array_values(array_unique(array_map('intval', $validated['forward_entry_ids'])));

        if ($disposition->document_path !== null && Storage::disk('local')->exists($disposition->document_path)) {
            Storage::disk('local')->delete($disposition->document_path);
        }

        $disposition->update([
            'incoming_letter_id' => $letter->id,
            'instruction' => $validated['instruction'] ?? '',
            'actions' => $actions,
            'forward_entry_ids' => $forwardEntryIds,
            'notes' => $validated['notes'] ?? null,
            'attachment_info' => $validated['attachment_info'] ?? null,
            'due_date' => $validated['due_date'] ?? null,
            // Status tidak diambil dari form: status adalah turunan tahap &
            // ACC tiap Ketua Tim (lihat syncTeamProgress()).
            'document_path' => null,
        ]);

        // Recipients only exist once the Sekretaris has forwarded it (stage
        // awaiting_team / done). Before that (awaiting_secretary dan juga
        // awaiting_chief), editing just updates the teams to forward to.
        if ($disposition->isForwarded()) {
            $recipientIds = $forwardRoster->memberUserIds($forwardEntryIds);
            $memberTeams = $forwardRoster->memberTeams($forwardEntryIds);

            $removed = $disposition->recipients()->whereNotIn('user_id', $recipientIds)->delete();
            $existingIds = $disposition->recipients()->pluck('user_id')->map('intval')->all();

            foreach ($recipientIds as $recipientId) {
                // Tim tujuan bisa berubah saat edit: perbarui juga milik penerima lama.
                $recipient = DispositionRecipient::query()->firstOrNew(
                    ['disposition_id' => $disposition->id, 'user_id' => $recipientId],
                    ['status' => DispositionStatus::Pending],
                );
                $recipient->team_entry_ids = $memberTeams[$recipientId] ?? null;
                $recipient->save();
            }

            // Only notify recipients that were added by this update.
            $newRecipientIds = array_values(array_diff($recipientIds, $existingIds));
            if ($newRecipientIds !== []) {
                Notification::send(
                    User::query()->whereIn('id', $newRecipientIds)->get(),
                    new DispositionAssignedNotification($disposition),
                );
            }

            // Penerima berubah: hitung ulang tahap dari status tiap Ketua Tim
            // (mis. tambah Ketua Tim baru pada disposisi yang sudah selesai).
            if ($removed > 0 || $newRecipientIds !== []) {
                $this->syncTeamProgress($disposition);
            }
        }

        IndexDocumentJob::dispatch('disposition', $disposition->id);

        $activityLogger->log(
            action: 'update',
            module: 'dispositions',
            recordId: $disposition->id,
            description: "Memperbarui disposisi {$disposition->disposition_number}.",
            oldValues: $oldValues,
            newValues: $disposition->only(['incoming_letter_id', 'instruction', 'actions', 'forward_entry_ids', 'status', 'stage']),
        );

        return redirect()->route('dispositions.show', $disposition)
            ->with('success', 'Disposisi berhasil diperbarui.');
    }

    /**
     * Flow-aware Tindak Lanjut transitions. Each step is guarded by
     * DispositionPolicy so the stage can only move along the allowed flow.
     */
    public function transition(
        TransitionDispositionRequest $request,
        Disposition $disposition,
        ForwardRosterService $forwardRoster,
        ActivityLogger $activityLogger,
    ): RedirectResponse {
        $action = (string) $request->validated('action');

        /** @var User $user */
        $user = $request->user();

        if ($action === 'teruskan') {
            return $this->forwardToTeam($disposition, $forwardRoster, $activityLogger);
        }

        $message = match ($action) {
            'ajukan' => $this->submitToChief($disposition),
            'acc_chief' => $this->approveByChief($disposition),
            'terima' => $this->accept($disposition, $user, $request->validated('response_notes')),
            'batal' => $this->cancelAcceptance($disposition, $user),
            default => abort(422, 'Aksi tindak lanjut tidak dikenal.'),
        };

        IndexDocumentJob::dispatch('disposition', $disposition->id);

        $activityLogger->log(
            action: 'update',
            module: 'dispositions',
            recordId: $disposition->id,
            description: "Tindak lanjut disposisi {$disposition->disposition_number}: {$action}.",
            newValues: ['action' => $action, 'stage' => $disposition->fresh()?->stage->value],
        );

        return back()->with('success', $message);
    }

    /**
     * Sekretaris sends the disposal up to the Kepala Biro for approval.
     */
    private function submitToChief(Disposition $disposition): string
    {
        Gate::authorize('submitToChief', $disposition);

        $disposition->update(['stage' => DispositionStage::AwaitingChief]);

        return 'Disposisi diajukan ke Kepala Biro.';
    }

    /**
     * Kepala Biro approves and returns it to the Sekretaris to forward.
     */
    private function approveByChief(Disposition $disposition): string
    {
        Gate::authorize('approveByChief', $disposition);

        $disposition->update(['stage' => DispositionStage::AwaitingSecretary]);

        return 'Disposisi di-ACC Kepala Biro dan dikembalikan ke Sekretaris.';
    }

    /**
     * Ketua Tim accepts (ACC) the forwarded disposition.
     */
    private function accept(Disposition $disposition, User $user, ?string $notes): string
    {
        return DB::transaction(function () use ($disposition, $user, $notes): string {
            // Kunci baris disposisi: dua Ketua Tim yang ACC bersamaan tidak
            // boleh sama-sama menyimpulkan "belum semua ACC".
            $locked = Disposition::query()->lockForUpdate()->findOrFail($disposition->id);
            Gate::authorize('accept', $locked);

            // Hanya baris milik user ini yang belum ACC: idempoten terhadap
            // double-click / submit ganda.
            $locked->recipients()
                ->where('user_id', $user->id)
                ->where('status', '!=', DispositionStatus::Completed->value)
                ->update([
                    'status' => DispositionStatus::Completed,
                    'response_notes' => $notes,
                    'completed_at' => now(),
                ]);

            [$done, $total] = $this->syncTeamProgress($locked);

            return $done === $total
                ? 'ACC tercatat. Semua Ketua Tim sudah ACC, disposisi selesai.'
                : "ACC tercatat ({$done}/{$total} Ketua Tim). Menunggu Ketua Tim lainnya.";
        });
    }

    /**
     * Ketua Tim cancels their own ACC; ACC Ketua Tim lain tetap utuh.
     */
    private function cancelAcceptance(Disposition $disposition, User $user): string
    {
        return DB::transaction(function () use ($disposition, $user): string {
            $locked = Disposition::query()->lockForUpdate()->findOrFail($disposition->id);
            Gate::authorize('revert', $locked);

            $locked->recipients()
                ->where('user_id', $user->id)
                ->update(['status' => DispositionStatus::Pending, 'completed_at' => null]);

            [$done, $total] = $this->syncTeamProgress($locked);

            return "ACC Anda dibatalkan ({$done}/{$total} Ketua Tim sudah ACC).";
        });
    }

    /**
     * Tahap & status disposisi adalah agregat dari status tiap penerima:
     * selesai hanya bila SEMUA Ketua Tim sudah ACC.
     *
     * @return array{0: int, 1: int} [jumlah sudah ACC, total penerima]
     */
    private function syncTeamProgress(Disposition $disposition): array
    {
        $total = $disposition->recipients()->count();
        $done = $disposition->recipients()
            ->where('status', DispositionStatus::Completed->value)
            ->count();
        $allDone = $total > 0 && $done === $total;
        $justCompleted = $allDone && $disposition->stage !== DispositionStage::Done;

        $disposition->update([
            'status' => $allDone ? DispositionStatus::Completed : DispositionStatus::InProgress,
            'stage' => $allDone ? DispositionStage::Done : DispositionStage::AwaitingTeam,
            'completed_at' => $allDone ? ($disposition->completed_at ?? now()) : null,
        ]);

        if ($justCompleted) {
            $this->notifyCompletion($disposition);
        }

        return [$done, $total];
    }

    /**
     * Sekretaris forwards a Kepala Biro disposal to the selected Ketua Tim.
     */
    private function forwardToTeam(
        Disposition $disposition,
        ForwardRosterService $forwardRoster,
        ActivityLogger $activityLogger,
    ): RedirectResponse {
        Gate::authorize('forward', $disposition);

        $forwardEntryIds = $disposition->forward_entry_ids ?? [];
        $recipientIds = $forwardRoster->memberUserIds($forwardEntryIds);

        if ($recipientIds === []) {
            throw ValidationException::withMessages([
                'forward' => 'Belum ada Ketua Tim pada tim yang dipilih Kepala Biro. Hubungi Kepala Biro untuk melengkapi daftar tim.',
            ]);
        }

        $memberTeams = $forwardRoster->memberTeams($forwardEntryIds);

        foreach ($recipientIds as $recipientId) {
            DispositionRecipient::query()->firstOrCreate(
                ['disposition_id' => $disposition->id, 'user_id' => $recipientId],
                ['status' => DispositionStatus::Pending, 'team_entry_ids' => $memberTeams[$recipientId] ?? null],
            );
        }

        $disposition->update([
            'stage' => DispositionStage::AwaitingTeam,
            'status' => DispositionStatus::InProgress,
        ]);

        Notification::send(
            User::query()->whereIn('id', $recipientIds)->get(),
            new DispositionAssignedNotification($disposition),
        );

        IndexDocumentJob::dispatch('disposition', $disposition->id);

        $activityLogger->log(
            action: 'update',
            module: 'dispositions',
            recordId: $disposition->id,
            description: "Meneruskan disposisi {$disposition->disposition_number} ke Ketua Tim.",
            newValues: ['stage' => DispositionStage::AwaitingTeam->value, 'recipients' => $recipientIds],
        );

        return back()->with('success', 'Disposisi diteruskan ke Ketua Tim.');
    }

    public function destroy(Disposition $disposition, ActivityLogger $activityLogger): RedirectResponse
    {
        Gate::authorize('delete', $disposition);

        $number = $disposition->disposition_number;
        $disposition->delete();

        IndexDocumentJob::dispatch('disposition', $disposition->id);

        $activityLogger->log(
            action: 'delete',
            module: 'dispositions',
            recordId: $disposition->id,
            description: "Menghapus disposisi {$number}.",
        );

        return redirect()->route('dispositions.index')
            ->with('success', 'Disposisi berhasil dihapus.');
    }

    /**
     * Disposisi yang sedang menunggu tindakan user ini, mengikuti aturan
     * DispositionPolicy (approveByChief / forward / accept).
     *
     * @param  Builder<Disposition>  $query
     * @return Builder<Disposition>
     */
    private function scopeAwaitingAction(Builder $query, User $user): Builder
    {
        $canApprove = $user->hasPermission('dispositions.update');
        $canForward = $user->hasPermission('dispositions.forward');
        $canRespond = $user->hasPermission('dispositions.respond');

        if (! $canApprove && ! $canForward && ! $canRespond) {
            return $query->whereRaw('1 = 0');
        }

        return $query->where(function (Builder $q) use ($user, $canApprove, $canForward, $canRespond): void {
            if ($canApprove) {
                $q->orWhere('stage', DispositionStage::AwaitingChief->value);
            }

            if ($canForward) {
                $q->orWhere('stage', DispositionStage::AwaitingSecretary->value);
            }

            if ($canRespond) {
                $q->orWhere(fn (Builder $sub) => $sub
                    ->where('stage', DispositionStage::AwaitingTeam->value)
                    ->whereHas('recipients', fn ($rq) => $rq
                        ->where('user_id', $user->id)
                        ->where('status', '!=', DispositionStatus::Completed->value)));
            }
        });
    }

    /**
     * Versi per baris dari scopeAwaitingAction(), memakai relasi recipients
     * yang sudah dimuat (tanpa query tambahan).
     */
    private function needsActionFrom(Disposition $disposition, User $user): bool
    {
        return match ($disposition->stage) {
            DispositionStage::AwaitingChief => $user->hasPermission('dispositions.update'),
            DispositionStage::AwaitingSecretary => $user->hasPermission('dispositions.forward'),
            DispositionStage::AwaitingTeam => $user->hasPermission('dispositions.respond')
                && $disposition->recipients->contains(
                    static fn (DispositionRecipient $r): bool => $r->user_id === $user->id
                        && $r->status !== DispositionStatus::Completed,
                ),
            DispositionStage::Done => false,
        };
    }

    private function notifySecretaries(Disposition $disposition): void
    {
        $secretaries = User::query()
            ->where('is_active', true)
            ->whereHas('roles', static fn ($q) => $q->where('slug', 'sekretaris'))
            ->get();

        if ($secretaries->isNotEmpty()) {
            Notification::send($secretaries, new DispositionAwaitingForwardNotification($disposition));
        }
    }

    /**
     * Semua Ketua Tim sudah ACC: kabari Kepala Biro & Sekretaris.
     */
    private function notifyCompletion(Disposition $disposition): void
    {
        $users = User::query()
            ->where('is_active', true)
            ->whereHas('roles', static fn ($q) => $q->whereIn('slug', ['kepala_biro', 'sekretaris']))
            ->get();

        if ($users->isNotEmpty()) {
            Notification::send($users, new DispositionCompletedNotification($disposition));
        }
    }

    private function seesEveryDisposition(User $user): bool
    {
        return $user->hasPermission('dispositions.create')
            || $user->hasPermission('dispositions.forward');
    }

    /**
     * @return array{institution_name: string, unit_name: string, title: string}
     */
    private function templateHeader(): array
    {
        return [
            'institution_name' => SystemSetting::getValue('institution_name', (string) config('arsify.disposition.institution_name')) ?: 'BADAN PUSAT STATISTIK',
            'unit_name' => SystemSetting::getValue('unit_name', (string) config('arsify.disposition.unit_name')) ?: 'SEKRETARIAT UTAMA',
            'title' => SystemSetting::getValue('disposition_header_title', 'LEMBAR DISPOSISI') ?: 'LEMBAR DISPOSISI',
        ];
    }

    /**
     * Tim beserta nama anggotanya; dipakai untuk filter dan menampilkan
     * penerima tujuan sebelum disposisi diteruskan Sekretaris.
     *
     * @return list<array{id: int, division_name: string, members: list<string>}>
     */
    private function teamOptions(): array
    {
        return array_values(
            ForwardRosterEntry::query()
                ->with('members')
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get(['id', 'division_name'])
                ->map(static fn (ForwardRosterEntry $entry): array => [
                    'id' => $entry->id,
                    'division_name' => $entry->division_name,
                    'members' => array_values(
                        $entry->members
                            ->pluck('name')
                            ->filter()
                            ->map(static fn (mixed $name): string => (string) $name)
                            ->all(),
                    ),
                ])
                ->all(),
        );
    }

    /**
     * Progress per tim (division) for users who oversee every disposition.
     *
     * Dihitung dari status penerima milik anggota tim itu sendiri, bukan dari
     * tahap disposisi: bila diteruskan ke 3 tim dan baru Tim A yang ACC, Tim A
     * dihitung "done" sementara Tim B dan C masih "awaiting_team".
     *
     * @return list<array{id: int, division: string, total: int, awaiting_team: int, done: int}>
     */
    private function teamSummary(): array
    {
        $entries = ForwardRosterEntry::query()->with('members:id,forward_roster_entry_id,user_id')->get(['id', 'division_name']);
        $divisions = $entries->pluck('division_name', 'id');
        /** @var array<int, list<int>> $memberIds */
        $memberIds = $entries
            ->mapWithKeys(static fn (ForwardRosterEntry $entry): array => [
                $entry->id => $entry->members->pluck('user_id')->filter()->map('intval')->values()->all(),
            ])
            ->all();
        $summary = [];

        Disposition::query()
            ->with('recipients:id,disposition_id,user_id,team_entry_ids,status')
            ->get(['id', 'stage', 'forward_entry_ids'])
            ->each(function (Disposition $disposition) use (&$summary, $divisions, $memberIds): void {
                foreach ($disposition->forward_entry_ids ?? [] as $entryId) {
                    $summary[$entryId] ??= [
                        'id' => $entryId,
                        'division' => (string) ($divisions[$entryId] ?? 'Tim #'.$entryId),
                        'total' => 0,
                        'awaiting_team' => 0,
                        'done' => 0,
                    ];

                    $summary[$entryId]['total']++;

                    // Belum diteruskan: belum menjadi tanggungan tim mana pun.
                    if (! $disposition->isForwarded()) {
                        continue;
                    }

                    // Tim penerima dicatat saat diteruskan (team_entry_ids);
                    // data lama tanpa catatan memakai anggota tim saat ini.
                    $teamRecipients = $disposition->recipients->filter(
                        static fn (DispositionRecipient $r): bool => $r->team_entry_ids !== null
                            ? in_array((int) $entryId, $r->team_entry_ids, true)
                            : in_array($r->user_id, $memberIds[$entryId] ?? [], true),
                    );

                    // Tidak ada penerima yang cocok (mis. data lama dan anggota
                    // tim sudah berganti): jatuh kembali ke tahap disposisi.
                    $teamDone = $teamRecipients->isEmpty()
                        ? $disposition->stage === DispositionStage::Done
                        : $teamRecipients->every(
                            static fn (DispositionRecipient $r): bool => $r->status === DispositionStatus::Completed,
                        );

                    $summary[$entryId][$teamDone ? 'done' : 'awaiting_team']++;
                }
            });

        usort($summary, static fn (array $a, array $b): int => $b['total'] <=> $a['total']);

        return $summary;
    }

    /**
     * Surat final yang bisa langsung didisposisi (untuk Kepala Biro). Kosong
     * bila pengguna tidak berhak membuat disposisi.
     *
     * @return list<array<string, mixed>>
     */
    private function disposableLetters(User $user): array
    {
        if (! $user->hasPermission('dispositions.create')) {
            return [];
        }

        $canViewConfidential = $user->hasPermission('incoming_letters.view_confidential');

        return array_values(
            IncomingLetter::query()
                ->where('status', IncomingLetterStatus::Final->value)
                ->whereDoesntHave('dispositions')
                ->when(! $canViewConfidential, fn ($q) => $q->nonConfidential())
                ->latest('id')
                ->limit(50)
                ->get(['id', 'agenda_number', 'letter_number', 'sender', 'subject', 'urgency', 'received_date'])
                ->map(static fn (IncomingLetter $letter): array => [
                    'id' => $letter->id,
                    'agenda_number' => $letter->agenda_number,
                    'letter_number' => $letter->letter_number,
                    'sender' => $letter->sender,
                    'subject' => $letter->subject,
                    'urgency' => $letter->urgency,
                    'received_date' => $letter->received_date,
                ])
                ->all(),
        );
    }

    /**
     * @return list<array{value: string, label: string}>
     */
    private function stageOptions(): array
    {
        return array_map(
            static fn (DispositionStage $stage): array => [
                'value' => $stage->value,
                'label' => $stage->label(),
            ],
            DispositionStage::cases(),
        );
    }

    /**
     * @return list<array{number: int, label: string}>
     */
    private function actionOptions(): array
    {
        return array_values(
            collect(Disposition::STANDARD_ACTIONS)
                ->map(static fn (string $label, int $num): array => ['number' => $num, 'label' => $label])
                ->all(),
        );
    }
}
