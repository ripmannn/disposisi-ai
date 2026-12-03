<?php

namespace App\Services;

use Illuminate\Support\Facades\Process;

class PdfInspectorService
{
    /**
     * Count total pages in a PDF file.
     */
    public function countPages(string $absolutePath): int
    {
        if (! is_file($absolutePath)) {
            return 0;
        }

        $content = @file_get_contents($absolutePath);
        if (! is_string($content) || $content === '') {
            return 0;
        }

        $pageMatches = [];
        $count = preg_match_all('/\/Type\s*\/Page\b(?!s)/', $content, $pageMatches);
        if (is_int($count) && $count > 0) {
            return $count;
        }

        if (preg_match('/\/Count\s+(\d+)/', $content, $matches) === 1) {
            return max(1, (int) $matches[1]);
        }

        return 1;
    }

    /**
     * Extract embedded text from a text-based PDF.
     */
    public function extractText(string $absolutePath): string
    {
        if (! is_file($absolutePath)) {
            return '';
        }

        $binary = $this->resolvePdftotextBinary();
        if ($binary !== null) {
            try {
                $result = Process::timeout(20)->run([$binary, '-layout', $absolutePath, '-']);
                if ($result->successful()) {
                    $output = trim($result->output());
                    if ($output !== '') {
                        return $output;
                    }
                }
            } catch (\Throwable) {
                // Fall back to pure-PHP stream extraction when pdftotext fails.
            }
        }

        $content = @file_get_contents($absolutePath);
        if (! is_string($content) || $content === '') {
            return '';
        }

        $extractedChunks = [];

        if (preg_match_all('/stream\r?\n(.*?)\r?\nendstream/s', $content, $streams) > 0) {
            foreach ($streams[1] as $rawStream) {
                $decoded = @gzuncompress($rawStream);
                $streamData = is_string($decoded) ? $decoded : $rawStream;
                $text = $this->parseTextOperators($streamData);
                if ($text !== '') {
                    $extractedChunks[] = $text;
                }
            }
        }

        if ($extractedChunks === []) {
            $directText = $this->parseTextOperators($content);
            if ($directText !== '') {
                $extractedChunks[] = $directText;
            }
        }

        return trim(preg_replace('/\s+/u', ' ', implode("\n", $extractedChunks)) ?? '');
    }

    public function resolvePdftotextBinary(): ?string
    {
        $configured = (string) config('arsify.ai.pdftotext_binary', 'pdftotext');

        return $this->findExecutable($configured, [
            'C:\\Program Files\\poppler\\Library\\bin\\pdftotext.exe',
            'C:\\Program Files\\poppler\\bin\\pdftotext.exe',
            'C:\\poppler\\Library\\bin\\pdftotext.exe',
            'C:\\ProgramData\\chocolatey\\bin\\pdftotext.exe',
        ]);
    }

    /**
     * @param  list<string>  $windowsCandidates
     */
    private function findExecutable(string $configured, array $windowsCandidates): ?string
    {
        if ($configured !== '' && is_file($configured)) {
            return $configured;
        }

        if (PHP_OS_FAMILY === 'Windows') {
            foreach ($windowsCandidates as $candidate) {
                if (is_file($candidate)) {
                    return $candidate;
                }
            }

            $where = Process::timeout(5)->run(['where.exe', $configured]);
            if ($where->successful()) {
                $firstLine = trim(strtok($where->output(), "\r\n") ?: '');
                if ($firstLine !== '' && is_file($firstLine)) {
                    return $firstLine;
                }
            }

            return null;
        }

        $which = Process::timeout(5)->run(['which', $configured]);
        if ($which->successful()) {
            $path = trim($which->output());
            if ($path !== '' && is_file($path)) {
                return $path;
            }
        }

        // Fallback: web/process environments frequently have a restricted PATH.
        if (! str_contains($configured, '/')) {
            foreach (['/usr/local/bin', '/usr/bin', '/bin', '/opt/homebrew/bin', '/opt/local/bin'] as $dir) {
                $candidate = $dir.'/'.$configured;
                if (is_file($candidate) && is_executable($candidate)) {
                    return $candidate;
                }
            }
        }

        return null;
    }

    private function parseTextOperators(string $stream): string
    {
        $parts = [];

        if (preg_match_all('/\(([^()\\\\]*(?:\\\\.[^()\\\\]*)*)\)\s*Tj/s', $stream, $tjMatches) > 0) {
            foreach ($tjMatches[1] as $raw) {
                $parts[] = $this->unescapePdfString($raw);
            }
        }

        if (preg_match_all('/\[(.*?)\]\s*TJ/s', $stream, $tjArrayMatches) > 0) {
            foreach ($tjArrayMatches[1] as $arrayBody) {
                if (preg_match_all('/\(([^()\\\\]*(?:\\\\.[^()\\\\]*)*)\)/s', $arrayBody, $inner) > 0) {
                    $parts[] = implode('', array_map($this->unescapePdfString(...), $inner[1]));
                }
            }
        }

        return trim(implode(' ', $parts));
    }

    private function unescapePdfString(string $value): string
    {
        return strtr($value, [
            '\\(' => '(',
            '\\)' => ')',
            '\\\\' => '\\',
            '\\n' => "\n",
            '\\r' => "\r",
            '\\t' => "\t",
        ]);
    }
}
