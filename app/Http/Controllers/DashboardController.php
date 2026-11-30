<?php

namespace App\Http\Controllers;

use App\Enums\DispositionStatus;
use App\Enums\IncomingLetterStatus;
use App\Enums\LetterUrgency;
use App\Models\Disposition;
use App\Models\Event;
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
            ->when(! $canViewConfidential, fn ($q) => $q->where('urgency', '!=', LetterUrgency::Rahasia->value));

        $totalIncoming = (clone $incomingBaseQuery)->count();
        $incomingToday = (clone $incomingBaseQuery)->whereDate('received_date', $today)->count();
        $draftIncomingCount = IncomingLetter::query()
            ->where('status', IncomingLetterStatus::Draft->value)
            ->when(! $canViewConfidential, fn ($q) => $q->where('urgency', '!=', LetterUrgency::Rahasia->value))
            ->count();

        $totalOutgoing = OutgoingLetter::query()->count();
        $outgoingToday = OutgoingLetter::query()->whereDate('letter_date', $today)->count();

        $dispositionBaseQuery = Disposition::query()
            ->when(
                $user->hasRole('pegawai') && ! $user->hasPermission('dispositions.create'),
                fn ($q) => $q->whereHas('recipients', fn ($rq) => $rq->where('user_id', $user->id)),
            );

        $totalDispositions = (clone $dispositionBaseQuery)->count();
        $pendingDispositions = (clone $dispositionBaseQuery)
            ->where('status', DispositionStatus::Pending->value)
            ->count();

        $todayEvents = Event::query()
            ->with('participants:id,name')
            ->whereDate('start_at', '<=', $today)
            ->whereDate('end_at', '>=', $today)
            ->orderBy('start_at')
            ->limit(6)
            ->get()
            ->map(static fn (Event $event): array => [
                'id' => $event->id,
                'title' => $event->title,
                'start_at' => $event->start_at->format('Y-m-d H:i'),
                'end_at' => $event->end_at->format('Y-m-d H:i'),
                'location' => $event->location,
                'event_type' => $event->event_type,
                'participants_count' => $event->participants->count(),
            ]);

        $upcomingEvents = Event::query()
            ->with('participants:id,name')
            ->whereBetween('start_at', [now()->startOfDay(), now()->addDays(7)->endOfDay()])
            ->orderBy('start_at')
            ->limit(8)
            ->get()
            ->map(static fn (Event $event): array => [
                'id' => $event->id,
                'title' => $event->title,
                'start_at' => $event->start_at->format('Y-m-d H:i'),
                'end_at' => $event->end_at->format('Y-m-d H:i'),
                'location' => $event->location,
                'event_type' => $event->event_type,
                'participants_count' => $event->participants->count(),
            ]);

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

        $recentIncoming = (clone $incomingBaseQuery)
            ->latest('id')
            ->limit(5)
            ->get(['id', 'agenda_number', 'letter_number', 'sender', 'subject', 'urgency', 'received_date']);

        return Inertia::render('Dashboard/Index', [
            'kpis' => [
                'total_incoming' => $totalIncoming,
                'total_outgoing' => $totalOutgoing,
                'total_dispositions' => $totalDispositions,
                'pending_dispositions' => $pendingDispositions,
                'incoming_today' => $incomingToday,
                'outgoing_today' => $outgoingToday,
                'today_events_count' => $todayEvents->count(),
                'draft_incoming_count' => $draftIncomingCount,
            ],
            'monthly_trend' => $monthlyTrend,
            'today_events' => $todayEvents,
            'upcoming_events' => $upcomingEvents,
            'recent_incoming' => $recentIncoming,
        ]);
    }
}
