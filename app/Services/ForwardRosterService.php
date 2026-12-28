<?php

namespace App\Services;

use App\Models\ForwardRosterEntry;
use App\Models\ForwardRosterMember;
use Illuminate\Support\Collection;

class ForwardRosterService
{
    /**
     * Active roster entries in display order, with their members eager-loaded.
     *
     * @return Collection<int, ForwardRosterEntry>
     */
    public function orderedEntries(): Collection
    {
        return ForwardRosterEntry::query()
            ->where('is_active', true)
            ->with('members')
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();
    }

    /**
     * Numbered roster options for forms and the disposition sheet.
     *
     * @param  list<int>|null  $selectedEntryIds
     * @return list<array{id: int, number: int, division_name: string, selected: bool, members: list<array{id: int, name: string}>}>
     */
    public function options(?array $selectedEntryIds = null): array
    {
        $selected = array_map('intval', $selectedEntryIds ?? []);

        return array_values(
            $this->orderedEntries()
                ->values()
                ->map(function (ForwardRosterEntry $entry) use ($selected): array {
                    return [
                        'id' => $entry->id,
                        'number' => $entry->sort_order,
                        'division_name' => $entry->division_name,
                        'selected' => in_array($entry->id, $selected, true),
                        'members' => array_values(
                            $entry->members
                                ->map(static fn (ForwardRosterMember $member): array => [
                                    'id' => $member->id,
                                    'name' => $member->name ?? '',
                                ])
                                ->all(),
                        ),
                    ];
                })
                ->all(),
        );
    }

    /**
     * Per user: tim (di antara $entryIds) yang beranggotakan user tersebut.
     *
     * @param  list<int>  $entryIds
     * @return array<int, list<int>> user_id => list of entry ids
     */
    public function memberTeams(array $entryIds): array
    {
        if ($entryIds === []) {
            return [];
        }

        $teams = [];
        ForwardRosterMember::query()
            ->whereIn('forward_roster_entry_id', $entryIds)
            ->whereNotNull('user_id')
            ->orderBy('forward_roster_entry_id')
            ->get(['forward_roster_entry_id', 'user_id'])
            ->each(function (ForwardRosterMember $member) use (&$teams): void {
                $teams[(int) $member->user_id][] = (int) $member->forward_roster_entry_id;
            });

        return array_map(static fn (array $ids): array => array_values(array_unique($ids)), $teams);
    }

    /**
     * Resolve the distinct users behind the given roster entry ids.
     *
     * @param  list<int>  $entryIds
     * @return list<int>
     */
    public function memberUserIds(array $entryIds): array
    {
        if ($entryIds === []) {
            return [];
        }

        return array_values(
            ForwardRosterMember::query()
                ->whereIn('forward_roster_entry_id', $entryIds)
                ->whereNotNull('user_id')
                ->pluck('user_id')
                ->map(static fn (mixed $id): int => (int) $id)
                ->unique()
                ->all(),
        );
    }
}
