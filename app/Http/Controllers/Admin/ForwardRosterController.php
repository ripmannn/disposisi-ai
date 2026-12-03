<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreForwardRosterEntryRequest;
use App\Http\Requests\UpdateForwardRosterEntryRequest;
use App\Models\ForwardRosterEntry;
use App\Models\User;
use App\Services\ActivityLogger;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class ForwardRosterController extends Controller
{
    public function store(StoreForwardRosterEntryRequest $request, ActivityLogger $activityLogger): RedirectResponse
    {
        $validated = $request->validated();

        $sortOrder = $validated['sort_order'] ?? ((int) (ForwardRosterEntry::query()->max('sort_order') ?? 0) + 1);

        $entry = ForwardRosterEntry::query()->create([
            'division_name' => $validated['division_name'],
            'is_active' => $validated['is_active'] ?? true,
            'sort_order' => (int) $sortOrder,
        ]);

        $this->syncMembers($entry, $validated['member_user_ids'] ?? []);

        $activityLogger->log(
            action: 'create',
            module: 'forward_roster',
            recordId: $entry->id,
            description: "Menambah baris Diteruskan Kepada: {$entry->division_name}.",
        );

        return back()->with('success', 'Baris Diteruskan Kepada berhasil ditambahkan.');
    }

    public function update(
        UpdateForwardRosterEntryRequest $request,
        ForwardRosterEntry $entry,
        ActivityLogger $activityLogger,
    ): RedirectResponse {
        $validated = $request->validated();

        $entry->update([
            'division_name' => $validated['division_name'],
            'is_active' => $validated['is_active'] ?? $entry->is_active,
            'sort_order' => $validated['sort_order'] ?? $entry->sort_order,
        ]);

        $this->syncMembers($entry, $validated['member_user_ids'] ?? []);

        $activityLogger->log(
            action: 'update',
            module: 'forward_roster',
            recordId: $entry->id,
            description: "Memperbarui baris Diteruskan Kepada: {$entry->division_name}.",
        );

        return back()->with('success', 'Baris Diteruskan Kepada berhasil diperbarui.');
    }

    public function destroy(ForwardRosterEntry $entry, ActivityLogger $activityLogger): RedirectResponse
    {
        $name = $entry->division_name;
        $entry->delete();

        $activityLogger->log(
            action: 'delete',
            module: 'forward_roster',
            description: "Menghapus baris Diteruskan Kepada: {$name}.",
        );

        return back()->with('success', 'Baris Diteruskan Kepada berhasil dihapus.');
    }

    public function move(Request $request, ForwardRosterEntry $entry, ActivityLogger $activityLogger): RedirectResponse
    {
        $direction = $request->string('direction')->toString() === 'up' ? 'up' : 'down';

        $neighbor = $direction === 'up'
            ? ForwardRosterEntry::query()->where('sort_order', '<', $entry->sort_order)->orderByDesc('sort_order')->orderByDesc('id')->first()
            : ForwardRosterEntry::query()->where('sort_order', '>', $entry->sort_order)->orderBy('sort_order')->orderBy('id')->first();

        if ($neighbor !== null) {
            $current = $entry->sort_order;
            $entry->update(['sort_order' => $neighbor->sort_order]);
            $neighbor->update(['sort_order' => $current]);

            $activityLogger->log(
                action: 'update',
                module: 'forward_roster',
                recordId: $entry->id,
                description: "Mengubah urutan baris Diteruskan Kepada: {$entry->division_name}.",
            );
        }

        return back()->with('success', 'Urutan berhasil diubah.');
    }

    /**
     * @param  array<int, int|string>  $userIds
     */
    private function syncMembers(ForwardRosterEntry $entry, array $userIds): void
    {
        $entry->members()->delete();

        $ids = array_values(array_unique(array_map('intval', $userIds)));
        $users = User::query()->whereIn('id', $ids)->get(['id', 'name'])->keyBy('id');

        $order = 1;
        foreach ($ids as $id) {
            $user = $users->get($id);
            if ($user === null) {
                continue;
            }

            $entry->members()->create([
                'user_id' => $user->id,
                'name' => $user->name,
                'sort_order' => $order++,
            ]);
        }
    }
}
