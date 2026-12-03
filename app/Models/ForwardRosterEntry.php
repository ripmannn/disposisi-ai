<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * One numbered line of the "Diteruskan kepada" roster on the disposition sheet.
 *
 * @property int $id
 * @property int $sort_order
 * @property string $division_name
 * @property bool $is_active
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['division_name', 'sort_order', 'is_active'])]
class ForwardRosterEntry extends Model
{
    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'is_active' => true,
        'sort_order' => 0,
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'sort_order' => 'integer',
        ];
    }

    /**
     * @return HasMany<ForwardRosterMember, $this>
     */
    public function members(): HasMany
    {
        return $this->hasMany(ForwardRosterMember::class)->orderBy('sort_order')->orderBy('id');
    }
}
