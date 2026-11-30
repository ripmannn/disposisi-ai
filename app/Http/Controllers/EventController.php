<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\User;
use App\Services\ActivityLogger;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class EventController extends Controller
{
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Event::class);

        $eventType = $request->string('event_type')->toString();
        $search = trim($request->string('search')->toString());

        $events = Event::query()
            ->with(['participants:id,name,position,unit', 'creator:id,name'])
            ->when($eventType !== '', fn ($q) => $q->where('event_type', $eventType))
            ->when($search !== '', function ($q) use ($search): void {
                $q->where(function ($sub) use ($search): void {
                    $sub->where('title', 'like', "%{$search}%")
                        ->orWhere('location', 'like', "%{$search}%");
                });
            })
            ->orderBy('start_at')
            ->get()
            ->map(static fn (Event $event): array => [
                'id' => $event->id,
                'title' => $event->title,
                'start_at' => $event->start_at->format('Y-m-d\TH:i'),
                'end_at' => $event->end_at->format('Y-m-d\TH:i'),
                'location' => $event->location,
                'event_type' => $event->event_type,
                'notes' => $event->notes,
                'participant_ids' => $event->participants->pluck('id')->values()->all(),
                'participants' => $event->participants->map(static fn (User $u): array => [
                    'id' => $u->id,
                    'name' => $u->name,
                    'position' => $u->position,
                ])->values()->all(),
                'creator_name' => $event->creator?->name,
            ]);

        $employees = User::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'position', 'unit']);

        return Inertia::render('Events/Index', [
            'events' => $events,
            'employees' => $employees,
            'filters' => [
                'event_type' => $eventType,
                'search' => $search,
            ],
            'eventTypes' => ['Rapat', 'Koordinasi', 'Kunjungan', 'Seremonial', 'Lainnya'],
        ]);
    }

    public function store(Request $request, ActivityLogger $activityLogger): RedirectResponse
    {
        Gate::authorize('create', Event::class);

        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'start_at' => ['required', 'date'],
            'end_at' => ['required', 'date', 'after_or_equal:start_at'],
            'location' => ['nullable', 'string', 'max:255'],
            'event_type' => ['required', 'string', 'max:50'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'participant_ids' => ['nullable', 'array'],
            'participant_ids.*' => ['integer', 'exists:users,id'],
        ]);

        $event = Event::query()->create([
            'title' => $validated['title'],
            'start_at' => $validated['start_at'],
            'end_at' => $validated['end_at'],
            'location' => $validated['location'] ?? null,
            'event_type' => $validated['event_type'],
            'notes' => $validated['notes'] ?? null,
            'created_by' => $user->id,
        ]);

        $event->participants()->sync($validated['participant_ids'] ?? []);

        $activityLogger->log(
            action: 'create',
            module: 'events',
            recordId: $event->id,
            description: "Menambahkan agenda kegiatan: {$event->title}.",
            newValues: ['title' => $event->title, 'start_at' => $event->start_at->toIso8601String()],
        );

        return back()->with('success', 'Agenda kegiatan berhasil ditambahkan.');
    }

    public function update(Request $request, Event $event, ActivityLogger $activityLogger): RedirectResponse
    {
        Gate::authorize('update', $event);

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'start_at' => ['required', 'date'],
            'end_at' => ['required', 'date', 'after_or_equal:start_at'],
            'location' => ['nullable', 'string', 'max:255'],
            'event_type' => ['required', 'string', 'max:50'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'participant_ids' => ['nullable', 'array'],
            'participant_ids.*' => ['integer', 'exists:users,id'],
        ]);

        $old = $event->only(['title', 'location', 'event_type']);

        $event->update([
            'title' => $validated['title'],
            'start_at' => $validated['start_at'],
            'end_at' => $validated['end_at'],
            'location' => $validated['location'] ?? null,
            'event_type' => $validated['event_type'],
            'notes' => $validated['notes'] ?? null,
        ]);

        if (array_key_exists('participant_ids', $validated)) {
            $event->participants()->sync($validated['participant_ids'] ?? []);
        }

        $activityLogger->log(
            action: 'update',
            module: 'events',
            recordId: $event->id,
            description: "Memperbarui agenda kegiatan: {$event->title}.",
            oldValues: $old,
            newValues: ['title' => $event->title],
        );

        return back()->with('success', 'Agenda kegiatan berhasil diperbarui.');
    }

    public function reschedule(Request $request, Event $event, ActivityLogger $activityLogger): RedirectResponse
    {
        Gate::authorize('update', $event);

        $validated = $request->validate([
            'start_at' => ['required', 'date'],
            'end_at' => ['required', 'date', 'after_or_equal:start_at'],
        ]);

        $event->update($validated);

        $activityLogger->log(
            action: 'update',
            module: 'events',
            recordId: $event->id,
            description: "Memindahkan jadwal kegiatan {$event->title} via kalender.",
            newValues: $validated,
        );

        return back()->with('success', 'Jadwal kegiatan berhasil dipindahkan.');
    }

    public function destroy(Event $event, ActivityLogger $activityLogger): RedirectResponse
    {
        Gate::authorize('delete', $event);

        $title = $event->title;
        $event->delete();

        $activityLogger->log(
            action: 'delete',
            module: 'events',
            recordId: $event->id,
            description: "Menghapus agenda kegiatan: {$title}.",
        );

        return back()->with('success', 'Agenda kegiatan berhasil dihapus.');
    }
}
