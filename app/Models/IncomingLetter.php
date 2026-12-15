<?php

namespace App\Models;

use App\Enums\ExtractionStatus;
use App\Enums\IncomingLetterStatus;
use App\Enums\LetterUrgency;
use Database\Factories\IncomingLetterFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string|null $agenda_number
 * @property string|null $letter_number
 * @property Carbon|null $letter_date
 * @property Carbon|null $received_date
 * @property string|null $sender
 * @property string|null $sender_code
 * @property string|null $subject
 * @property LetterUrgency $urgency
 * @property string|null $file_path
 * @property string|null $file_name
 * @property string|null $file_mime
 * @property int|null $file_size
 * @property IncomingLetterStatus $status
 * @property ExtractionStatus $extraction_status
 * @property array<string, mixed>|null $extracted_metadata
 * @property string|null $extraction_error
 * @property int|null $verified_by
 * @property Carbon|null $verified_at
 * @property int $created_by
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property Carbon|null $deleted_at
 * @property int|null $dispositions_count
 */
#[Fillable([
    'agenda_number',
    'letter_number',
    'letter_date',
    'received_date',
    'sender',
    'sender_code',
    'subject',
    'urgency',
    'file_path',
    'file_name',
    'file_mime',
    'file_size',
    'status',
    'extraction_status',
    'extracted_metadata',
    'extraction_error',
    'verified_by',
    'verified_at',
    'created_by',
])]
class IncomingLetter extends Model
{
    /** @use HasFactory<IncomingLetterFactory> */
    use HasFactory, SoftDeletes;

    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'urgency' => 'Biasa',
        'status' => 'draft',
        'extraction_status' => 'skipped',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'letter_date' => 'date:Y-m-d',
            'received_date' => 'date:Y-m-d',
            'urgency' => LetterUrgency::class,
            'status' => IncomingLetterStatus::class,
            'extraction_status' => ExtractionStatus::class,
            'extracted_metadata' => 'array',
            'verified_at' => 'datetime',
            'file_size' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function verifier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'verified_by');
    }

    /**
     * @return HasMany<Disposition, $this>
     */
    public function dispositions(): HasMany
    {
        return $this->hasMany(Disposition::class);
    }

    /**
     * @param  Builder<IncomingLetter>  $query
     * @return Builder<IncomingLetter>
     */
    #[Scope]
    protected function finalOnly(Builder $query): Builder
    {
        return $query->where('status', IncomingLetterStatus::Final->value);
    }

    /**
     * @param  Builder<IncomingLetter>  $query
     * @return Builder<IncomingLetter>
     */
    #[Scope]
    protected function nonConfidential(Builder $query): Builder
    {
        return $query->whereNotIn('urgency', [
            LetterUrgency::Rahasia->value,
            LetterUrgency::SangatRahasia->value,
        ]);
    }

    public function isConfidential(): bool
    {
        return in_array($this->urgency, [LetterUrgency::Rahasia, LetterUrgency::SangatRahasia], true);
    }

    public function isFinal(): bool
    {
        return $this->status === IncomingLetterStatus::Final;
    }
}
