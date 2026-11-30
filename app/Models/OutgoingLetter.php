<?php

namespace App\Models;

use Database\Factories\OutgoingLetterFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $letter_number
 * @property int $manuscript_type_id
 * @property int $letter_level_id
 * @property int $classification_id
 * @property Carbon $letter_date
 * @property string $recipient
 * @property string $subject
 * @property string|null $notes
 * @property string|null $file_path
 * @property string|null $file_name
 * @property int $created_by
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property Carbon|null $deleted_at
 */
#[Fillable([
    'letter_number',
    'manuscript_type_id',
    'letter_level_id',
    'classification_id',
    'letter_date',
    'recipient',
    'subject',
    'notes',
    'file_path',
    'file_name',
    'created_by',
])]
class OutgoingLetter extends Model
{
    /** @use HasFactory<OutgoingLetterFactory> */
    use HasFactory, SoftDeletes;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'letter_date' => 'date:Y-m-d',
        ];
    }

    /**
     * @return BelongsTo<ManuscriptType, $this>
     */
    public function manuscriptType(): BelongsTo
    {
        return $this->belongsTo(ManuscriptType::class);
    }

    /**
     * @return BelongsTo<LetterLevel, $this>
     */
    public function letterLevel(): BelongsTo
    {
        return $this->belongsTo(LetterLevel::class);
    }

    /**
     * @return BelongsTo<Classification, $this>
     */
    public function classification(): BelongsTo
    {
        return $this->belongsTo(Classification::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
