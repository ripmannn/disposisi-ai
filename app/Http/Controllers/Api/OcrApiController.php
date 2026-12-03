<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\IncomingLetter;
use App\Services\LocalFieldExtractor;
use App\Services\OcrService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;

class OcrApiController extends Controller
{
    /**
     * Run local OCR (Tesseract) on an uploaded image region and return regex
     * candidates for the letter metadata. No AI / no external API is used.
     */
    public function extract(
        Request $request,
        OcrService $ocrService,
        LocalFieldExtractor $extractor,
    ): JsonResponse {
        Gate::authorize('create', IncomingLetter::class);

        $validated = $request->validate([
            'images' => ['required', 'array', 'min:1', 'max:10'],
            'images.*' => ['required', 'string'],
            'mime' => ['required', 'string', 'in:image/png,image/jpeg'],
        ]);

        $mime = (string) $validated['mime'];
        $extension = $mime === 'image/png' ? 'png' : 'jpg';

        $texts = [];
        $lastError = null;

        foreach ($validated['images'] as $encoded) {
            $binary = $this->decode((string) $encoded);
            if ($binary === null) {
                continue;
            }

            $relative = 'ocr_tmp/'.Str::random(20).'.'.$extension;
            Storage::disk('local')->put($relative, $binary);
            $absolute = Storage::disk('local')->path($relative);

            try {
                $texts[] = $ocrService->extractTextFromFile($absolute, $mime);
            } catch (Throwable $e) {
                $lastError = $e->getMessage();
            } finally {
                Storage::disk('local')->delete($relative);
            }
        }

        if ($texts === [] && $lastError !== null) {
            return $this->error($lastError !== '' ? $lastError : 'OCR gagal dijalankan.');
        }

        $text = trim(implode("\n", array_filter(
            $texts,
            static fn (string $chunk): bool => trim($chunk) !== '',
        )));

        return response()->json([
            'success' => true,
            'message' => 'OCR selesai.',
            'data' => [
                'text' => $text,
                'fields' => $extractor->extract($text),
            ],
            'meta' => null,
        ]);
    }

    /**
     * Render a PDF page to a PNG preview (base64) so the client can draw a
     * focus rectangle on a PDF before running OCR.
     */
    public function render(Request $request, OcrService $ocrService): JsonResponse
    {
        Gate::authorize('create', IncomingLetter::class);

        $validated = $request->validate([
            'file' => ['required', 'string'],
            'mime' => ['required', 'string', 'in:application/pdf'],
            'page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $binary = $this->decode($validated['file']);
        if ($binary === null) {
            return $this->error('Berkas tidak valid atau kosong.');
        }

        $relative = 'ocr_tmp/'.Str::random(20).'.pdf';
        Storage::disk('local')->put($relative, $binary);
        $absolute = Storage::disk('local')->path($relative);

        try {
            $png = $ocrService->renderPdfPageToPng($absolute, (int) ($validated['page'] ?? 1));
        } finally {
            Storage::disk('local')->delete($relative);
        }

        if ($png === null) {
            return $this->error('Gagal merender halaman PDF (periksa Poppler/pdftoppm).');
        }

        return response()->json([
            'success' => true,
            'message' => 'Halaman PDF berhasil dirender.',
            'data' => [
                'image' => base64_encode($png),
                'mime' => 'image/png',
            ],
            'meta' => null,
        ]);
    }

    private function decode(string $value): ?string
    {
        if (str_contains($value, ',')) {
            $value = substr($value, (int) strpos($value, ',') + 1);
        }

        $binary = base64_decode($value, true);

        return ($binary === false || $binary === '') ? null : $binary;
    }

    private function error(string $message): JsonResponse
    {
        return response()->json([
            'success' => false,
            'message' => $message,
            'data' => null,
            'meta' => null,
        ], 422);
    }
}
