<?php

namespace App\Models;

use App\Enums\DispositionStage;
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
 * @property list<int>|null $actions
 * @property list<int>|null $forward_entry_ids
 * @property string|null $notes
 * @property string|null $attachment_info
 * @property string|null $document_path
 * @property DispositionStatus $status
 * @property DispositionStage $stage
 * @property Carbon|null $completed_at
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
    'actions',
    'forward_entry_ids',
    'notes',
    'attachment_info',
    'document_path',
    'status',
    'stage',
    'completed_at',
    'due_date',
    'created_by',
])]
class Disposition extends Model
{
    /** @use HasFactory<DispositionFactory> */
    use HasFactory, SoftDeletes;

    /**
     * Standard 20 disposition action options matching the official BPS disposition sheet.
     *
     * @var array<int, string>
     */
    public const array STANDARD_ACTIONS = [
        1 => 'Edarkan',
        2 => 'Mohon dihadiri/diwakili',
        3 => 'Dampingi',
        4 => 'Bicarakan dengan saya',
        5 => 'Dibahas bersama',
        6 => 'Dijadwalkan',
        7 => 'Teliti dan tanggapi',
        8 => 'Siapkan draft/bahan',
        9 => 'Siapkan jawaban sesuai ketentuan',
        10 => 'Siapkan laporan/laporkan',
        11 => 'Dapat disetujui',
        12 => 'Ditolak',
        13 => 'Perbaiki',
        14 => 'Untuk diselesaikan',
        15 => 'Koordinasikan',
        16 => 'Untuk diketahui',
        17 => 'Untuk menjadi perhatian',
        18 => 'Tindak lanjut',
        19 => 'Untuk arsip',
        20 => 'Bahan TPJ',
    ];

    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'status' => 'pending',
        'stage' => 'awaiting_secretary',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'actions' => 'array',
            'forward_entry_ids' => 'array',
            'status' => DispositionStatus::class,
            'stage' => DispositionStage::class,
            'completed_at' => 'date:Y-m-d',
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
     * Sudah diteruskan Sekretaris ke Ketua Tim (baris penerima sudah ada).
     */
    public function isForwarded(): bool
    {
        return in_array($this->stage, [DispositionStage::AwaitingTeam, DispositionStage::Done], true);
    }

    /**
     * @return HasMany<DispositionRecipient, $this>
     */
    public function recipients(): HasMany
    {
        return $this->hasMany(DispositionRecipient::class);
    }
}
