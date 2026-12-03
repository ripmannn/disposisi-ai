<?php

namespace App\Services;

/**
 * Extracts candidate metadata from raw OCR text using deterministic regex /
 * heuristics. No AI: used by the local "OCR" mode so the AI can be skipped.
 */
class LocalFieldExtractor
{
    /**
     * Field labels commonly found on Indonesian official letters.
     *
     * @var list<string>
     */
    private const LABELS = [
        'nomor', 'no', 'hal', 'perihal', 'tentang', 'sifat', 'lampiran',
        'tanggal', 'tgl', 'hari', 'waktu', 'tempat', 'agenda', 'kepada',
        'yth', 'dari', 'kepada yth',
    ];

    /**
     * @return array{
     *     letter_number: list<string>,
     *     letter_date: list<string>,
     *     sender: list<string>,
     *     subject: list<string>,
     *     urgency: list<string>
     * }
     */
    public function extract(string $text): array
    {
        $merged = $this->mergeColonLines($text);
        $raw = $this->rawLines($merged);
        $nonEmpty = array_values(array_filter(
            $raw,
            static fn (string $line): bool => trim($line) !== '',
        ));

        return [
            'letter_number' => $this->letterNumbers($raw),
            'letter_date' => $this->dates($merged),
            'sender' => $this->senders($nonEmpty),
            'subject' => $this->subjects($raw),
            'urgency' => $this->urgencies($nonEmpty),
        ];
    }

    /**
     * Re-join lines that only contain the value's leading colon onto the label
     * line, e.g. ["Nomor", ": B-1/2026"] becomes ["Nomor : B-1/2026"].
     */
    private function mergeColonLines(string $text): string
    {
        $raw = preg_split('/\r\n|\r|\n/', $text) ?: [];
        $out = [];

        foreach ($raw as $line) {
            $trim = trim($line);

            if ($trim !== '' && str_starts_with($trim, ':') && $out !== []) {
                $last = count($out) - 1;
                $out[$last] = rtrim($out[$last]).' '.$trim;

                continue;
            }

            $out[] = $line;
        }

        return implode("\n", $out);
    }

    /**
     * @return list<string>
     */
    private function rawLines(string $text): array
    {
        $lines = preg_split('/\r\n|\r|\n/', $text) ?: [];

        return array_map(static fn (string $line): string => trim($line), $lines);
    }

    /**
     * @param  list<string>  $lines
     * @return list<string>
     */
    private function letterNumbers(array $lines): array
    {
        $found = [];

        foreach ($lines as $index => $line) {
            $value = $this->labeledValue($lines, $index, '/^\s*(?:nomor|no)\b\s*[:.]?\s*(.*)$/i', 1);
            if ($value !== null) {
                $found[] = $value;
            }
        }

        foreach ($lines as $line) {
            if (preg_match_all('/\b[A-Z]{1,5}(?:[-\/][0-9A-Z.]+){1,6}\b/', $line, $matches) > 0) {
                foreach ($matches[0] as $candidate) {
                    $found[] = $candidate;
                }
            }
        }

        return $this->unique($found);
    }

    /**
     * @return list<string>
     */
    private function dates(string $text): array
    {
        $months = [
            'januari' => 1, 'februari' => 2, 'maret' => 3, 'april' => 4, 'mei' => 5,
            'juni' => 6, 'juli' => 7, 'agustus' => 8, 'september' => 9, 'oktober' => 10,
            'november' => 11, 'desember' => 12,
        ];

        $found = [];

        if (preg_match_all('/\b(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})\b/u', $text, $matches, PREG_SET_ORDER) > 0) {
            foreach ($matches as $set) {
                $month = $months[mb_strtolower($set[2])] ?? null;
                if ($month !== null) {
                    $found[] = sprintf('%04d-%02d-%02d', (int) $set[3], $month, (int) $set[1]);
                }
            }
        }

        if (preg_match_all('/\b(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})\b/', $text, $matches, PREG_SET_ORDER) > 0) {
            foreach ($matches as $set) {
                $found[] = sprintf('%04d-%02d-%02d', (int) $set[3], (int) $set[2], (int) $set[1]);
            }
        }

        return $this->unique($found);
    }

    /**
     * @param  list<string>  $lines
     * @return list<string>
     */
    private function senders(array $lines): array
    {
        $keywords = [
            'direktur', 'direktorat', 'kepala', 'badan', 'kementerian', 'dinas',
            'sekretariat', 'sekretaris', 'pusat', 'lembaga', 'biro', 'bagian',
            'subbagian', 'deputi', 'inspektorat', 'balai', 'universitas', 'fakultas',
            'yayasan', 'perusahaan', 'pemerintah', 'walikota', 'bupati', 'gubernur',
        ];

        $keywordPattern = '/\b('.implode('|', array_map(
            static fn (string $keyword): string => preg_quote($keyword, '/'),
            $keywords,
        )).')\b/ui';
        $labelPattern = $this->labelPattern();

        $total = max(1, count($lines));
        $top = [];
        $bottom = [];

        foreach ($lines as $index => $line) {
            if (preg_match($labelPattern, $line) === 1) {
                continue;
            }

            if (preg_match($keywordPattern, $line) !== 1) {
                continue;
            }

            $candidate = $this->cleanValue($line);
            $cursor = $index + 1;
            $extra = [];

            // Absorb wrapped continuation lines (usually start lowercase).
            while (count($extra) < 2 && isset($lines[$cursor])) {
                $next = trim($lines[$cursor]);
                if ($this->looksLikeLabel($next) || preg_match('/^[a-z]/u', $next) !== 1) {
                    break;
                }
                $extra[] = $this->cleanValue($next);
                $cursor++;
            }

            $candidate = trim($candidate.' '.implode(' ', array_filter($extra)));

            // Signature blocks sit near the bottom; rank those first.
            if ($index >= (int) ($total * 0.5)) {
                $bottom[] = $candidate;
            } else {
                $top[] = $candidate;
            }
        }

        return $this->unique(array_merge($bottom, $top));
    }

    /**
     * @param  list<string>  $lines
     * @return list<string>
     */
    private function subjects(array $lines): array
    {
        $found = [];

        foreach ($lines as $index => $line) {
            // "Hal/Perihal" often wraps onto the next line(s).
            $value = $this->labeledValue($lines, $index, '/^\s*(?:perihal|hal|tentang)\b\s*[:.]?\s*(.*)$/i', 3);
            if ($value !== null) {
                $found[] = $value;
            }
        }

        // OCR often drops the "Hal/Perihal" label, leaving only the value (and
        // its wrapped continuation). Fall back to the first title-like line.
        if ($found === []) {
            $fallback = $this->subjectFallback($lines);
            if ($fallback !== null) {
                $found[] = $fallback;
            }
        }

        return $this->unique($found);
    }

    /**
     * Guess the subject when the label is missing: pick the first title-like
     * phrase near the top, then join its wrapped continuation lines.
     *
     * @param  list<string>  $lines
     */
    private function subjectFallback(array $lines): ?string
    {
        $total = max(1, count($lines));
        $limit = max(3, (int) ceil($total * 0.6));

        foreach ($lines as $index => $line) {
            if ($index > $limit) {
                break;
            }

            $candidate = $this->subjectCandidateText($line);
            if (! $this->looksLikeSubject($candidate)) {
                continue;
            }

            $parts = [$candidate];
            $cursor = $index + 1;
            $guard = 0;

            while (isset($lines[$cursor]) && $guard < 3) {
                $guard++;
                $next = trim($lines[$cursor]);

                if ($next === '') {
                    $cursor++;

                    continue;
                }

                if (! $this->looksLikeSubjectContinuation($next)) {
                    break;
                }

                $parts[] = $this->subjectCandidateText($next);
                $cursor++;
            }

            return trim(implode(' ', array_filter($parts)));
        }

        return null;
    }

    /**
     * When the label is gone, a value can sit after a short, non-subject prefix
     * (e.g. "1 (satu) set : Undangan ..."). Take the part after the first colon
     * when the prefix is short enough to be a discarded table cell.
     */
    private function subjectCandidateText(string $line): string
    {
        if (preg_match('/^(.{1,40}?)\s*:\s*(.+)$/u', trim($line), $matches) === 1) {
            return trim($matches[2]);
        }

        return trim($line);
    }

    private function looksLikeSubject(string $text): bool
    {
        $text = trim($text, " \t.:,;-");

        if (mb_strlen($text) < 8 || preg_match('/\S+\s+\S+/u', $text) !== 1) {
            return false;
        }

        if ($this->looksLikeLabel($text)
            || $this->mentionsMonth($text)
            || $this->mentionsNumericDate($text)
            || $this->isCityLine($text)
            || $this->startsLikeSender($text)
            || $this->isUrgencyWord($text)
            || preg_match('/^\s*(?:yth\.?|kepada)\b/ui', $text) === 1
            || preg_match('/^\d/u', $text) === 1
            || preg_match('/\b[A-Z]{1,5}(?:[-\/][0-9A-Z.]+){1,6}\b/', $text) === 1
        ) {
            return false;
        }

        $letters = preg_match_all('/\p{L}/u', $text);

        return $letters !== false && $letters >= 8;
    }

    private function looksLikeSubjectContinuation(string $line): bool
    {
        $line = trim($line);

        if ($line === '' || $this->stopsContinuation($line) || $this->isUrgencyWord($line)) {
            return false;
        }

        // Reject short OCR noise (e.g. "Ng").
        if (preg_match('/\S+\s+\S+/u', $line) !== 1 && mb_strlen($line) < 4) {
            return false;
        }

        return true;
    }

    /**
     * @param  list<string>  $lines
     * @return list<string>
     */
    private function urgencies(array $lines): array
    {
        // Prefer the value on a "Sifat/Klasifikasi" row, and trust it.
        $labelled = [];

        foreach ($lines as $line) {
            if (preg_match('/^\s*(?:sifat|klasifikasi|keamanan)\b\s*[:.]?\s*(.*)$/i', $line, $matches) === 1) {
                $value = $this->matchUrgency($matches[1]);
                if ($value !== null) {
                    $labelled[] = $value;
                }
            }
        }

        if ($labelled !== []) {
            return $this->unique($labelled);
        }

        // Label dropped by OCR: scan the whole page as a last resort.
        $found = [];

        foreach ($lines as $line) {
            $value = $this->matchUrgency($line);
            if ($value !== null) {
                $found[] = $value;
            }
        }

        return $this->unique($found);
    }

    private function matchUrgency(string $text): ?string
    {
        // Longest phrases first so "Sangat Rahasia" wins over "Rahasia".
        $map = [
            'sangat rahasia' => 'Sangat Rahasia',
            'sangat penting' => 'Sangat Penting',
            'rahasia' => 'Rahasia',
            'penting' => 'Penting',
            'biasa' => 'Biasa',
        ];

        foreach ($map as $needle => $value) {
            if (preg_match('/\b'.preg_quote($needle, '/').'\b/ui', $text) === 1) {
                return $value;
            }
        }

        return null;
    }

    private function isUrgencyWord(string $text): bool
    {
        return preg_match('/\b(biasa|penting|rahasia|segera|konfidensial|terbatas)\b/ui', $text) === 1;
    }

    /**
     * Rebuild a labelled value: supports an empty value on the next line and
     * continuation lines (wrapped text) for up to $maxExtra lines.
     *
     * @param  list<string>  $lines
     */
    private function labeledValue(array $lines, int $index, string $labelRegex, int $maxExtra): ?string
    {
        if (! isset($lines[$index]) || preg_match($labelRegex, $lines[$index], $matches) !== 1) {
            return null;
        }

        $value = $this->cleanValue($matches[1] ?? '');
        $cursor = $index + 1;

        // Label with no inline value, e.g. "Nomor" then ": B-1/2026".
        if ($value === '' && isset($lines[$cursor]) && ! $this->looksLikeLabel($lines[$cursor])) {
            $value = $this->cleanValue($lines[$cursor]);
            $cursor++;
        }

        $extra = [];
        $guard = 0;
        while (count($extra) < $maxExtra && isset($lines[$cursor]) && $guard < 10) {
            $guard++;
            $next = trim($lines[$cursor]);

            // Skip the blank lines Tesseract inserts between rows.
            if ($next === '') {
                $cursor++;

                continue;
            }

            if ($this->stopsContinuation($next)) {
                break;
            }

            $extra[] = $this->cleanValue($next);
            $cursor++;
        }

        $parts = array_filter(array_merge([$value], $extra), static fn (string $part): bool => $part !== '');
        $full = trim(implode(' ', $parts));

        return $full !== '' ? $full : null;
    }

    private function looksLikeLabel(string $line): bool
    {
        return preg_match($this->labelPattern(), $line) === 1;
    }

    /**
     * A line that should not be swallowed as a continuation of the previous
     * (wrapped) value: a new label, a date, a place line, or a new field.
     */
    private function stopsContinuation(string $line): bool
    {
        if ($this->looksLikeLabel($line)) {
            return true;
        }

        if (preg_match('/^\s*[A-Za-z][A-Za-z\s\/]{1,28}\s*:/', $line) === 1) {
            return true;
        }

        if ($this->startsLikeSender($line)
            || $this->mentionsMonth($line)
            || $this->mentionsNumericDate($line)
            || $this->isCityLine($line)
        ) {
            return true;
        }

        return false;
    }

    private function startsLikeSender(string $line): bool
    {
        return preg_match(
            '/^\s*(direktur|direktorat|kepala|badan|kementerian|dinas|sekretariat|sekretaris|deputi|inspektorat|pusat|lembaga|biro|bagian|subbagian|balai)\b/ui',
            $line,
        ) === 1;
    }

    private function mentionsMonth(string $line): bool
    {
        return preg_match('/\b(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)\b/ui', $line) === 1;
    }

    private function mentionsNumericDate(string $line): bool
    {
        return preg_match('/\b\d{1,2}[-\/]\d{1,2}[-\/]\d{4}\b/', $line) === 1;
    }

    private function isCityLine(string $line): bool
    {
        return preg_match(
            '/^\s*(jakarta|bandung|surabaya|medan|semarang|yogyakarta|makassar|denpasar|bogor|bekasi|tangerang|depok|malang|palembang|balikpapan|pontianak|manado|padang|pekanbaru|banjarmasin|samarinda|jayapura|ambon|mataram|kupang|serang|jambi|surakarta|solo)\b/ui',
            $line,
        ) === 1;
    }

    private function labelPattern(): string
    {
        return '/^\s*('.implode('|', array_map(
            static fn (string $label): string => preg_quote($label, '/'),
            self::LABELS,
        )).')\b/ui';
    }

    private function cleanValue(string $value): string
    {
        return trim($value, " \t.:,;-");
    }

    /**
     * @param  list<string>  $values
     * @return list<string>
     */
    private function unique(array $values): array
    {
        $seen = [];
        $result = [];

        foreach ($values as $value) {
            $value = trim($value);
            if ($value === '' || isset($seen[$value])) {
                continue;
            }
            $seen[$value] = true;
            $result[] = $value;
        }

        return $result;
    }
}
