<?php

namespace App\Services;

use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Str;
use RuntimeException;

class OcrService
{
    public function __construct(
        private readonly PdfInspectorService $pdfInspector,
    ) {}

    /**
     * Extract text from a PDF or image file using local PDF parsing and Tesseract OCR.
     */
    public function extractTextFromFile(string $absolutePath, string $mimeType): string
    {
        if (! is_file($absolutePath)) {
            throw new RuntimeException('File dokumen tidak ditemukan di penyimpanan.');
        }

        if ($mimeType === 'application/pdf') {
            $embeddedText = $this->pdfInspector->extractText($absolutePath);
            if (mb_strlen(trim($embeddedText)) >= 40) {
                return trim($embeddedText);
            }

            return $this->ocrScannedPdf($absolutePath);
        }

        return $this->runTesseractOnImage($absolutePath);
    }

    public function isTesseractAvailable(): bool
    {
        return $this->resolveTesseractBinary() !== null;
    }

    public function resolveTesseractBinary(): ?string
    {
        $configured = (string) config('arsify.ai.tesseract_binary', 'tesseract');
        $localAppData = getenv('LOCALAPPDATA') ?: '';

        $candidates = array_filter([
            'C:\\Program Files\\Tesseract-OCR\\tesseract.exe',
            'C:\\Program Files (x86)\\Tesseract-OCR\\tesseract.exe',
            $localAppData !== '' ? $localAppData.'\\Programs\\Tesseract-OCR\\tesseract.exe' : null,
            'C:\\ProgramData\\chocolatey\\bin\\tesseract.exe',
        ]);

        return $this->findExecutable($configured, array_values($candidates));
    }

    public function resolvePdftoppmBinary(): ?string
    {
        $configured = (string) config('arsify.ai.pdftoppm_binary', 'pdftoppm');

        return $this->findExecutable($configured, [
            'C:\\Program Files\\poppler\\Library\\bin\\pdftoppm.exe',
            'C:\\Program Files\\poppler\\bin\\pdftoppm.exe',
            'C:\\poppler\\Library\\bin\\pdftoppm.exe',
            'C:\\ProgramData\\chocolatey\\bin\\pdftoppm.exe',
        ]);
    }

    private function ocrScannedPdf(string $absolutePath): string
    {
        $pdftoppm = $this->resolvePdftoppmBinary();
        if ($pdftoppm === null) {
            throw new RuntimeException(
                'PDF berbasis gambar (scan) membutuhkan Poppler (pdftoppm) dan Tesseract OCR. Pasang keduanya atau atur PDFTOPPM_BINARY & TESSERACT_BINARY di .env.',
            );
        }

        $tempDir = storage_path('app/private/tmp_ocr_'.Str::random(12));
        File::ensureDirectoryExists($tempDir);

        try {
            $maxPages = (int) config('arsify.ai.max_pdf_pages', 10);

            $conversion = Process::timeout(60)->run([
                $pdftoppm,
                '-png',
                '-f',
                '1',
                '-l',
                (string) $maxPages,
                $absolutePath,
                $tempDir.DIRECTORY_SEPARATOR.'page',
            ]);

            if (! $conversion->successful()) {
                throw new RuntimeException('Gagal mengonversi halaman PDF menjadi gambar untuk OCR.');
            }

            $images = glob($tempDir.DIRECTORY_SEPARATOR.'page*.png');
            if (! is_array($images) || $images === []) {
                return '';
            }

            sort($images);
            $texts = [];
            foreach ($images as $imagePath) {
                $pageText = $this->runTesseractOnImage($imagePath);
                if ($pageText !== '') {
                    $texts[] = $pageText;
                }
            }

            return trim(implode("\n\n", $texts));
        } finally {
            File::deleteDirectory($tempDir);
        }
    }

    /**
     * Render a single PDF page to PNG bytes. Used so a PDF can also be previewed
     * and given a focus rectangle in the OCR mode.
     */
    public function renderPdfPageToPng(string $absolutePath, int $page = 1, int $dpi = 200): ?string
    {
        if (! is_file($absolutePath)) {
            return null;
        }

        $pdftoppm = $this->resolvePdftoppmBinary();
        if ($pdftoppm === null) {
            return null;
        }

        $tempDir = storage_path('app/private/tmp_render_'.Str::random(12));
        File::ensureDirectoryExists($tempDir);

        try {
            $result = Process::timeout(90)->run([
                $pdftoppm,
                '-png',
                '-r',
                (string) $dpi,
                '-f',
                (string) max(1, $page),
                '-l',
                (string) max(1, $page),
                $absolutePath,
                $tempDir.DIRECTORY_SEPARATOR.'page',
            ]);

            if (! $result->successful()) {
                return null;
            }

            $images = glob($tempDir.DIRECTORY_SEPARATOR.'page*.png');
            if (! is_array($images) || $images === []) {
                return null;
            }

            sort($images);

            return (string) file_get_contents($images[0]);
        } finally {
            File::deleteDirectory($tempDir);
        }
    }

    private function runTesseractOnImage(string $imagePath): string
    {
        $tesseract = $this->resolveTesseractBinary();
        if ($tesseract === null) {
            throw new RuntimeException(
                'Tesseract OCR belum terpasang atau tidak ditemukan di PATH. Pasang Tesseract OCR (https://github.com/UB-Mannheim/tesseract/wiki) atau atur TESSERACT_BINARY di .env.',
            );
        }

        $result = Process::timeout(45)->run([$tesseract, $imagePath, 'stdout', '-l', 'ind+eng']);
        if ($result->successful()) {
            return trim($result->output());
        }

        $fallback = Process::timeout(45)->run([$tesseract, $imagePath, 'stdout']);
        if ($fallback->successful()) {
            return trim($fallback->output());
        }

        $errorOutput = trim($fallback->errorOutput() ?: $result->errorOutput());
        throw new RuntimeException(
            'Proses Tesseract OCR gagal'.($errorOutput !== '' ? ': '.$errorOutput : '.'),
        );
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

            if ($configured !== '') {
                $where = Process::timeout(5)->run(['where.exe', $configured]);
                if ($where->successful()) {
                    $firstLine = trim(strtok($where->output(), "\r\n") ?: '');
                    if ($firstLine !== '' && is_file($firstLine)) {
                        return $firstLine;
                    }
                }
            }

            return null;
        }

        if ($configured === '') {
            return null;
        }

        $which = Process::timeout(5)->run(['which', $configured]);
        if ($which->successful()) {
            $path = trim($which->output());
            if ($path !== '' && is_file($path)) {
                return $path;
            }
        }

        // Fallback: web/process environments frequently have a restricted PATH,
        // so also probe the standard binary directories directly.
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
}
