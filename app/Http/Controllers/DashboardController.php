<?php

namespace App\Http\Controllers;

use App\Enums\DispositionStage;
use App\Enums\DispositionStatus;
use App\Enums\IncomingLetterStatus;
use App\Models\Disposition;
use App\Models\ForwardRosterEntry;
use App\Models\IncomingLetter;
use App\Models\OutgoingLetter;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function index(Request $request): Response
    {
        /** @var User $user */
        $user = $request->user();
        $canViewConfidential = $user->hasPermission('incoming_letters.view_confidential');

        // Draft incoming letters must NOT be counted in official dashboard KPIs.
        $incomingBaseQuery = IncomingLetter::query()
            ->where('status', IncomingLetterStatus::Final->value)
            ->when(! $canViewConfidential, fn ($q) => $q->nonConfidential());

        $seesEveryDisposition = $user->hasPermission('dispositions.create')
            || $user->hasPermission('dispositions.forward');

        $dispositionBaseQuery = Disposition::query()
            ->when(
                ! $seesEveryDisposition,
                fn ($q) => $q->whereHas('recipients', fn ($rq) => $rq->where('user_id', $user->id)),
            );

        // Cakupan daftar disposisi di dashboard:
        //  all  -> Kepala Biro & Super Admin (semua disposisi)
        //  team -> Sekretaris (progres per tim)
        //  own  -> Ketua Tim & Pegawai (tugas sendiri)
        $dispositionScope = 'own';
        if ($user->hasPermission('dispositions.create')) {
            $dispositionScope = 'all';
        } elseif ($user->hasPermission('dispositions.forward')) {
            $dispositionScope = 'team';
        }

        // Ketua Tim / Pegawai: daftar tugas pribadi yang belum selesai.
        $myTasks = $dispositionScope === 'own'
            ? Inertia::defer(fn (): array => (clone $dispositionBaseQuery)
                ->with(['incomingLetter:id,subject,letter_number,sender,urgency', 'creator:id,name'])
                ->where('stage', '!=', DispositionStage::Done->value)
                ->latest('id')
                ->limit(8)
                ->get()
                ->map(static fn (Disposition $d): array => [
                    'id' => $d->id,
                    'disposition_number' => $d->disposition_number,
                    'subject' => $d->incomingLetter?->subject,
                    'sender' => $d->incomingLetter?->sender,
                    'urgency' => $d->incomingLetter?->urgency,
                    'stage' => $d->stage->value,
                    'due_date' => $d->due_date,
                    'creator' => $d->creator?->name,
                ])
                ->values()
                ->all(), 'panels')
            : [];

        // Sekretaris: progres per tim (divisi pada Diteruskan Kepada).
        $teamProgress = $dispositionScope === 'team'
            ? Inertia::defer(fn (): array => $this->teamProgress($dispositionBaseQuery), 'panels')
            : [];

        // Kepala Biro & Super Admin: daftar seluruh disposisi terbaru.
        $recentDispositions = $dispositionScope === 'all'
            ? Inertia::defer(fn (): array => (clone $dispositionBaseQuery)
                ->with(['incomingLetter:id,subject,sender,urgency', 'creator:id,name', 'recipients.user:id,name'])
                ->latest('id')
                ->limit(8)
                ->get()
                ->map(static fn (Disposition $d): array => [
                    'id' => $d->id,
                    'disposition_number' => $d->disposition_number,
                    'subject' => $d->incomingLetter?->subject,
                    'sender' => $d->incomingLetter?->sender,
                    'stage' => $d->stage->value,
                    'due_date' => $d->due_date,
                    'creator' => $d->creator?->name,
                    'recipients' => $d->recipients
                        ->map(static fn ($recipient): ?string => $recipient->user?->name)
                        ->filter()
                        ->values()
                        ->all(),
                ])
                ->values()
                ->all(), 'panels')
            : [];

        // Statistik surat (Total Surat Masuk/Keluar, tren, daftar terbaru) hanya
        // untuk Sekretaris & Super Admin.
        $showLetterStats = $user->hasPermission('incoming_letters.create');
        $recentIncoming = $showLetterStats
            ? Inertia::defer(fn () => (clone $incomingBaseQuery)
                ->latest('id')
                ->limit(5)
                ->get(['id', 'agenda_number', 'letter_number', 'sender', 'subject', 'urgency', 'received_date']), 'panels')
            : [];

        // Tren 6 bulan: 12 query hitung, jadi dimuat setelah halaman tampil.
        $monthlyTrend = $showLetterStats
            ? Inertia::defer(fn (): array => $this->monthlyTrend($incomingBaseQuery), 'trend')
            : [];

        // Ikhtisar tahap disposisi hanya untuk Kepala Biro, Sekretaris & Super Admin.
        $showDispositionOverview = $user->hasPermission('dispositions.create')
            || $user->hasPermission('dispositions.forward');

        return Inertia::render('Dashboard/index', [
            // Closure: hanya dihitung pada kunjungan penuh, tidak ikut dihitung
            // ulang saat permintaan lanjutan untuk deferred props.
            'kpis' => fn (): array => $this->kpis($user, $incomingBaseQuery, $dispositionBaseQuery),
            'disposition_scope' => $dispositionScope,
            'my_tasks' => $myTasks,
            'team_progress' => $teamProgress,
            'recent_dispositions' => $recentDispositions,
            'visibility' => [
                'letter_stats' => $showLetterStats,
                'disposition_overview' => $showDispositionOverview,
            ],
            'monthly_trend' => $monthlyTrend,
            'recent_incoming' => $recentIncoming,
        ]);
    }

    /**
     * @param  Builder<IncomingLetter>  $incomingBaseQuery
     * @param  Builder<Disposition>  $dispositionBaseQuery
     * @return array<string, int>
     */
    private function kpis(User $user, Builder $incomingBaseQuery, Builder $dispositionBaseQuery): array
    {
        $canViewConfidential = $user->hasPermission('incoming_letters.view_confidential');
        $today = now()->toDateString();
        $countStage = static fn (DispositionStage $stage): int => (clone $dispositionBaseQuery)
            ->where('stage', $stage->value)
            ->count();

        return [
            'total_incoming' => (clone $incomingBaseQuery)->count(),
            'total_outgoing' => OutgoingLetter::query()->count(),
            'total_dispositions' => (clone $dispositionBaseQuery)->count(),
            'pending_dispositions' => (clone $dispositionBaseQuery)
                ->where('status', DispositionStatus::Pending->value)
                ->count(),
            'incoming_today' => (clone $incomingBaseQuery)->whereDate('received_date', $today)->count(),
            'outgoing_today' => OutgoingLetter::query()->whereDate('letter_date', $today)->count(),
            // Draft hanya relevan bagi Sekretaris (pembuat surat).
            'draft_incoming_count' => $user->hasPermission('incoming_letters.create')
                ? IncomingLetter::query()
                    ->where('status', IncomingLetterStatus::Draft->value)
                    ->when(! $canViewConfidential, fn ($q) => $q->nonConfidential())
                    ->count()
                : 0,
            // Surat final yang belum punya disposisi = menunggu disposisi Kepala Biro.
            'awaiting_disposition_count' => (clone $incomingBaseQuery)
                ->whereDoesntHave('dispositions')
                ->count(),
            'awaiting_chief_count' => $countStage(DispositionStage::AwaitingChief),
            'awaiting_forward_count' => $countStage(DispositionStage::AwaitingSecretary),
            'awaiting_team_count' => $countStage(DispositionStage::AwaitingTeam),
        ];
    }

    /**
     * Sekretaris: progres per tim (divisi pada Diteruskan Kepada).
     *
     * @param  Builder<Disposition>  $dispositionBaseQuery
     * @return list<array{division: string, awaiting_team: int, done: int}>
     */
    private function teamProgress(Builder $dispositionBaseQuery): array
    {
        $divisions = ForwardRosterEntry::query()->pluck('division_name', 'id');
        $progress = [];

        (clone $dispositionBaseQuery)
            ->whereIn('stage', [DispositionStage::AwaitingTeam->value, DispositionStage::Done->value])
            ->get(['id', 'stage', 'forward_entry_ids'])
            ->each(function (Disposition $d) use (&$progress): void {
                foreach ($d->forward_entry_ids ?? [] as $entryId) {
                    $progress[$entryId] ??= ['awaiting_team' => 0, 'done' => 0];

                    if ($d->stage === DispositionStage::Done) {
                        $progress[$entryId]['done']++;
                    } else {
                        $progress[$entryId]['awaiting_team']++;
                    }
                }
            });

        $teamProgress = [];
        foreach ($progress as $entryId => $counts) {
            $teamProgress[] = [
                'division' => (string) ($divisions[$entryId] ?? 'Tim #'.$entryId),
                'awaiting_team' => $counts['awaiting_team'],
                'done' => $counts['done'],
            ];
        }

        usort($teamProgress, static fn (array $a, array $b): int => $b['awaiting_team'] <=> $a['awaiting_team']);

        return $teamProgress;
    }

    /**
     * @param  Builder<IncomingLetter>  $incomingBaseQuery
     * @return list<array{label: string, incoming: int, outgoing: int}>
     */
    private function monthlyTrend(Builder $incomingBaseQuery): array
    {
        for ($i = 5; $i >= 0; $i--) {
            $month = now()->subMonths($i);
            $monthStart = $month->copy()->startOfMonth()->toDateString();
            $monthEnd = $month->copy()->endOfMonth()->toDateString();

            $monthlyTrend[] = [
                'label' => $month->translatedFormat('M Y'),
                'incoming' => (clone $incomingBaseQuery)
                    ->whereBetween('received_date', [$monthStart, $monthEnd])
                    ->count(),
                'outgoing' => OutgoingLetter::query()
                    ->whereBetween('letter_date', [$monthStart, $monthEnd])
                    ->count(),
            ];
        }

        return $monthlyTrend;
    }
}
