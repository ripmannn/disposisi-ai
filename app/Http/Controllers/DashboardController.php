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
        $today = now()->toDateString();

        // Draft incoming letters must NOT be counted in official dashboard KPIs.
        $incomingBaseQuery = IncomingLetter::query()
            ->where('status', IncomingLetterStatus::Final->value)
            ->when(! $canViewConfidential, fn ($q) => $q->nonConfidential());

        $totalIncoming = (clone $incomingBaseQuery)->count();
        $incomingToday = (clone $incomingBaseQuery)->whereDate('received_date', $today)->count();
        // Draft hanya relevan bagi Sekretaris (pembuat surat).
        $draftIncomingCount = $user->hasPermission('incoming_letters.create')
            ? IncomingLetter::query()
                ->where('status', IncomingLetterStatus::Draft->value)
                ->when(! $canViewConfidential, fn ($q) => $q->nonConfidential())
                ->count()
            : 0;

        $totalOutgoing = OutgoingLetter::query()->count();
        $outgoingToday = OutgoingLetter::query()->whereDate('letter_date', $today)->count();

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

        $totalDispositions = (clone $dispositionBaseQuery)->count();
        $pendingDispositions = (clone $dispositionBaseQuery)
            ->where('status', DispositionStatus::Pending->value)
            ->count();

        // Surat final yang belum punya disposisi = menunggu disposisi Kepala Biro.
        $awaitingDispositionCount = (clone $incomingBaseQuery)
            ->whereDoesntHave('dispositions')
            ->count();

        $awaitingForwardCount = (clone $dispositionBaseQuery)
            ->where('stage', DispositionStage::AwaitingSecretary->value)
            ->count();

        $awaitingChiefCount = (clone $dispositionBaseQuery)
            ->where('stage', DispositionStage::AwaitingChief->value)
            ->count();

        $awaitingTeamCount = (clone $dispositionBaseQuery)
            ->where('stage', DispositionStage::AwaitingTeam->value)
            ->count();

        // Ketua Tim / Pegawai: daftar tugas pribadi yang belum selesai.
        $myTasks = $dispositionScope === 'own'
            ? (clone $dispositionBaseQuery)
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
                ->all()
            : [];

        // Sekretaris: progres per tim (divisi pada Diteruskan Kepada).
        $teamProgress = [];
        if ($dispositionScope === 'team') {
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

            foreach ($progress as $entryId => $counts) {
                $teamProgress[] = [
                    'division' => $divisions[$entryId] ?? 'Tim #'.$entryId,
                    'awaiting_team' => $counts['awaiting_team'],
                    'done' => $counts['done'],
                ];
            }

            usort($teamProgress, static fn (array $a, array $b): int => $b['awaiting_team'] <=> $a['awaiting_team']);
        }

        $monthlyTrend = [];
        for ($i = 5; $i >= 0; $i--) {
            $month = now()->subMonths($i);
            $monthStart = $month->startOfMonth()->toDateString();
            $monthEnd = $month->endOfMonth()->toDateString();

            $incomingMonth = (clone $incomingBaseQuery)
                ->whereBetween('received_date', [$monthStart, $monthEnd])
                ->count();

            $outgoingMonth = OutgoingLetter::query()
                ->whereBetween('letter_date', [$monthStart, $monthEnd])
                ->count();

            $monthlyTrend[] = [
                'label' => $month->translatedFormat('M Y'),
                'incoming' => $incomingMonth,
                'outgoing' => $outgoingMonth,
            ];
        }

        // Kepala Biro & Super Admin: daftar seluruh disposisi terbaru.
        $recentDispositions = $dispositionScope === 'all'
            ? (clone $dispositionBaseQuery)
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
                ->all()
            : [];

        // Statistik surat (Total Surat Masuk/Keluar, tren, daftar terbaru) hanya
        // untuk Sekretaris & Super Admin.
        $showLetterStats = $user->hasPermission('incoming_letters.create');
        $recentIncoming = $showLetterStats
            ? (clone $incomingBaseQuery)
                ->latest('id')
                ->limit(5)
                ->get(['id', 'agenda_number', 'letter_number', 'sender', 'subject', 'urgency', 'received_date'])
            : [];

        // Ikhtisar tahap disposisi hanya untuk Kepala Biro, Sekretaris & Super Admin.
        $showDispositionOverview = $user->hasPermission('dispositions.create')
            || $user->hasPermission('dispositions.forward');

        return Inertia::render('Dashboard/index', [
            'kpis' => [
                'total_incoming' => $totalIncoming,
                'total_outgoing' => $totalOutgoing,
                'total_dispositions' => $totalDispositions,
                'pending_dispositions' => $pendingDispositions,
                'incoming_today' => $incomingToday,
                'outgoing_today' => $outgoingToday,
                'draft_incoming_count' => $draftIncomingCount,
                'awaiting_disposition_count' => $awaitingDispositionCount,
                'awaiting_chief_count' => $awaitingChiefCount,
                'awaiting_forward_count' => $awaitingForwardCount,
                'awaiting_team_count' => $awaitingTeamCount,
            ],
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
}
