<?php

namespace App\Services;

use App\Models\Classification;
use App\Models\Disposition;
use App\Models\IncomingLetter;
use App\Models\LetterLevel;
use App\Models\LetterNumberSequence;
use App\Models\ManuscriptType;
use App\Models\SystemSetting;
use Carbon\CarbonInterface;
use Closure;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class NumberingService
{
    /**
     * Generate the next sequential agenda number for incoming letters.
     */
    public function generateIncomingAgendaNumber(?int $year = null): string
    {
        $targetYear = $year ?? now()->year;
        $prefix = SystemSetting::getValue('agenda_prefix', (string) config('arsify.numbering.agenda_prefix', 'AGD')) ?: 'AGD';
        $pattern = "{$prefix}-{$targetYear}-";

        $latest = IncomingLetter::withTrashed()
            ->where('agenda_number', 'like', $pattern.'%')
            ->orderByDesc('agenda_number')
            ->value('agenda_number');

        $nextSeq = 1;
        if (is_string($latest) && str_starts_with($latest, $pattern)) {
            $suffix = substr($latest, strlen($pattern));
            if (is_numeric($suffix)) {
                $nextSeq = ((int) $suffix) + 1;
            }
        }

        return sprintf('%s-%d-%04d', $prefix, $targetYear, $nextSeq);
    }

    /**
     * Generate the next sequential disposition number.
     */
    public function generateDispositionNumber(?int $year = null): string
    {
        $targetYear = $year ?? now()->year;
        $pattern = "DSP-{$targetYear}-";

        $latest = Disposition::withTrashed()
            ->where('disposition_number', 'like', $pattern.'%')
            ->orderByDesc('disposition_number')
            ->value('disposition_number');

        $nextSeq = 1;
        if (is_string($latest) && str_starts_with($latest, $pattern)) {
            $suffix = substr($latest, strlen($pattern));
            if (is_numeric($suffix)) {
                $nextSeq = ((int) $suffix) + 1;
            }
        }

        return sprintf('DSP-%d-%04d', $targetYear, $nextSeq);
    }

    /**
     * Preview the next outgoing letter number without mutating sequence state.
     */
    public function previewOutgoingNumber(
        ManuscriptType $manuscriptType,
        LetterLevel $letterLevel,
        Classification $classification,
        CarbonInterface $letterDate,
    ): string {
        $year = (int) $letterDate->year;
        $current = (int) (LetterNumberSequence::query()
            ->where('classification_id', $classification->id)
            ->where('year', $year)
            ->value('last_number') ?? 0);

        return $this->formatOutgoingNumber(
            $manuscriptType,
            $letterLevel,
            $classification,
            $letterDate,
            $current + 1,
        );
    }

    /**
     * Jalankan penyimpanan yang memakai nomor urut (nomor agenda / disposisi).
     *
     * Nomor dihitung dari nomor terakhir + 1, jadi dua penyimpanan bersamaan
     * bisa mendapat nomor yang sama dan salah satunya ditolak indeks unique.
     * Bila $retry, callback dijalankan ulang (callback wajib menghitung nomor
     * baru di dalamnya). Bila nomor diketik manual ($retry = false) atau
     * percobaan habis, jadi error validasi pada $field, bukan error 500.
     * Tiap percobaan memakai transaksi (savepoint bila sudah di dalam
     * transaksi) agar kegagalan tidak merusak transaksi luar.
     *
     * @template T
     *
     * @param  Closure(): T  $callback
     * @return T
     */
    public function withUniqueNumber(Closure $callback, string $field, bool $retry = true, int $attempts = 5): mixed
    {
        $attempts = $retry ? max(1, $attempts) : 1;

        for ($attempt = 1; ; $attempt++) {
            try {
                return DB::transaction($callback);
            } catch (UniqueConstraintViolationException $e) {
                if ($attempt >= $attempts) {
                    throw ValidationException::withMessages([
                        $field => $retry
                            ? 'Nomor otomatis bentrok dengan penyimpanan lain. Silakan simpan ulang.'
                            : 'Nomor ini baru saja dipakai. Gunakan nomor lain atau kosongkan agar dibuat otomatis.',
                    ]);
                }
            }
        }
    }

    /**
     * Atomically allocate and increment the outgoing letter sequence inside a DB transaction.
     */
    public function allocateOutgoingNumber(
        ManuscriptType $manuscriptType,
        LetterLevel $letterLevel,
        Classification $classification,
        CarbonInterface $letterDate,
    ): string {
        $year = (int) $letterDate->year;

        return DB::transaction(function () use ($manuscriptType, $letterLevel, $classification, $letterDate, $year): string {
            $sequence = LetterNumberSequence::query()
                ->where('classification_id', $classification->id)
                ->where('year', $year)
                ->lockForUpdate()
                ->first();

            if ($sequence === null) {
                $sequence = LetterNumberSequence::query()->create([
                    'classification_id' => $classification->id,
                    'year' => $year,
                    'last_number' => 0,
                    'updated_at' => now(),
                ]);
                $sequence = LetterNumberSequence::query()
                    ->whereKey($sequence->id)
                    ->lockForUpdate()
                    ->firstOrFail();
            }

            $nextNumber = $sequence->last_number + 1;
            $sequence->update([
                'last_number' => $nextNumber,
                'updated_at' => now(),
            ]);

            return $this->formatOutgoingNumber(
                $manuscriptType,
                $letterLevel,
                $classification,
                $letterDate,
                $nextNumber,
            );
        });
    }

    public function formatOutgoingNumber(
        ManuscriptType $manuscriptType,
        LetterLevel $letterLevel,
        Classification $classification,
        CarbonInterface $letterDate,
        int $sequenceNumber,
    ): string {
        $format = SystemSetting::getValue(
            'outgoing_number_format',
            (string) config('arsify.numbering.outgoing_format'),
        ) ?: '{level_code}/{sequence}/{manuscript_code}/{classification_code}/{month_roman}/{year}';

        $romans = [
            1 => 'I', 2 => 'II', 3 => 'III', 4 => 'IV',
            5 => 'V', 6 => 'VI', 7 => 'VII', 8 => 'VIII',
            9 => 'IX', 10 => 'X', 11 => 'XI', 12 => 'XII',
        ];

        $replacements = [
            '{level_code}' => $letterLevel->code,
            '{sequence}' => sprintf('%03d', $sequenceNumber),
            '{manuscript_code}' => $manuscriptType->code,
            '{classification_code}' => $classification->code,
            '{month_roman}' => $romans[(int) $letterDate->month] ?? 'I',
            '{month}' => sprintf('%02d', (int) $letterDate->month),
            '{year}' => (string) $letterDate->year,
        ];

        return strtr($format, $replacements);
    }
}
