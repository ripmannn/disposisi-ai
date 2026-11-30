<?php

namespace App\Models;

use App\Enums\DispositionStatus;
use Database\Factories\DispositionFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $incoming_letter_id
 * @property string $disposition_number
 * @property string $instruction
 * @property string|null $notes
 * @property string|null $document_path
 * @property DispositionStatus $status
 * @property Carbon|null $due_date
 * @property int $created_by
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property Carbon|null $deleted_at
 */
#[Fillable([
    'incoming_letter_id',
    'disposition_number',
    'instruction',
    'notes',
    'document_path',
    'status',
    'due_date',
    'created_by',
])]
class Disposition extends Model
{
    /** @use HasFactory<DispositionFactory> */
    use HasFactory, SoftDeletes;

    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'status' => 'pending',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'status' => DispositionStatus::class,
            'due_date' => 'date:Y-m-d',
        ];
    }

    /**
     * @return BelongsTo<IncomingLetter, $this>
     */
    public function incomingLetter(): BelongsTo
    {
        return $this->belongsTo(IncomingLetter::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /**
     * @return HasMany<DispositionRecipient, $this>
     */
    public function recipients(): HasMany
    {
        return $this->hasMany(DispositionRecipient::class);
    }
}
