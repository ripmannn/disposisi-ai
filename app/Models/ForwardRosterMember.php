<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * A person (optionally linked to a user) listed under a roster entry.
 *
 * @property int $id
 * @property int $forward_roster_entry_id
 * @property int|null $user_id
 * @property string|null $name
 * @property int $sort_order
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['forward_roster_entry_id', 'user_id', 'name', 'sort_order'])]
class ForwardRosterMember extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'sort_order' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<ForwardRosterEntry, $this>
     */
    public function entry(): BelongsTo
    {
        return $this->belongsTo(ForwardRosterEntry::class, 'forward_roster_entry_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
