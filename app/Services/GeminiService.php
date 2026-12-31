<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;
use Throwable;

class GeminiService
{
    /**
     * MIME types Gemini can read directly (vision / document understanding).
     *
     * @var list<string>
     */
    private const VISION_MIMES = ['application/pdf', 'image/jpeg', 'image/png'];

    /**
     * Extract structured letter metadata from OCR text.
     *
     * @return array{
     *     letter_number: array{value: ?string, confidence: float},
     *     letter_date: array{value: ?string, confidence: float},
     *     sender: array{value: ?string, confidence: float},
     *     subject: array{value: ?string, confidence: float}
     * }
     */
    public function extractMetadata(string $ocrText): array
    {
        return $this->requestMetadata([
            ['text' => $this->metadataPrompt($ocrText, false)],
        ]);
    }

    /**
     * Extract metadata straight from the document (PDF/image) so Gemini can read
     * the layout — including the division line next to the barcode/signature —
     * even when local OCR misses it. Falls back to OCR text when unavailable.
     *
     * @return array{
     *     letter_number: array{value: ?string, confidence: float},
     *     letter_date: array{value: ?string, confidence: float},
     *     sender: array{value: ?string, confidence: float},
     *     subject: array{value: ?string, confidence: float}
     * }
     */
    public function extractMetadataFromFile(string $absolutePath, string $mimeType, string $ocrText = ''): array
    {
        if (! $this->visionEnabled() || ! is_file($absolutePath) || ! in_array($mimeType, self::VISION_MIMES, true)) {
            return $this->extractMetadata($ocrText);
        }

        $contents = (string) file_get_contents($absolutePath);
        if ($contents === '') {
            return $this->extractMetadata($ocrText);
        }

        try {
            return $this->requestMetadata([
                ['inline_data' => ['mime_type' => $mimeType, 'data' => base64_encode($contents)]],
                ['text' => $this->metadataPrompt($ocrText, true)],
            ]);
        } catch (Throwable $e) {
            if (trim($ocrText) === '') {
                throw $e;
            }

            return $this->extractMetadata($ocrText);
        }
    }

    private function visionEnabled(): bool
    {
        return (bool) config('arsify.ai.use_vision', false)
            && (string) config('arsify.ai.gemini_api_key', '') !== '';
    }

    private function metadataPrompt(string $ocrText, bool $fromDocument): string
    {
        $senderFallback = $fromDocument
            ? 'Perhatikan tata letak pada gambar/PDF: blok tanda tangan umumnya di kanan bawah, berdekatan dengan barcode/QR, cap, atau tulisan "ttd". ABAIKAN kop surat di bagian paling atas bila blok tanda tangan tersedia.'
            : 'Jika tidak ada blok tanda tangan, gunakan nama instansi/kementerian pada kop surat.';

        return <<<PROMPT
Anda adalah sistem ekstraksi metadata surat resmi instansi pemerintah Indonesia.
Ekstrak 4 field:
1. letter_number (nomor surat)
2. letter_date (tanggal surat dalam format YYYY-MM-DD jika ditemukan, atau null)
3. sender (asal/pengirim surat)
4. subject (perihal/judul surat)

Panduan menentukan sender (asal/pengirim):
- Blok tanda tangan surat resmi biasanya berada di kanan bawah, sering berdekatan dengan
  barcode/QR, cap, atau tulisan "ttd". Susunan umumnya: baris pertama = jabatan/unit
  penerbit (contoh: "Direktur Metodologi Statistik dan Sains Data"), baris berikutnya =
  nama pejabat yang menandatangani (contoh: "Setia Pramana").
- Gunakan baris jabatan/unit itu sebagai sender. JANGAN gunakan nama orang sebagai sender.
- {$senderFallback}
- Tuliskan sender apa adanya dari dokumen (tanpa menambahkan kata lain).

Kembalikan HANYA JSON valid dengan struktur persis:
{
  "letter_number": {"value": string|null, "confidence": number_0_to_1},
  "letter_date": {"value": "YYYY-MM-DD"|null, "confidence": number_0_to_1},
  "sender": {"value": string|null, "confidence": number_0_to_1},
  "subject": {"value": string|null, "confidence": number_0_to_1}
}

Teks OCR (bila ada; dapat diabaikan bila gambar lebih jelas):
{$ocrText}
PROMPT;
    }

    /**
     * @param  list<array<string, mixed>>  $parts
     * @return array{
     *     letter_number: array{value: ?string, confidence: float},
     *     letter_date: array{value: ?string, confidence: float},
     *     sender: array{value: ?string, confidence: float},
     *     subject: array{value: ?string, confidence: float}
     * }
     */
    private function requestMetadata(array $parts): array
    {
        $apiKey = (string) config('arsify.ai.gemini_api_key', '');
        if ($apiKey === '') {
            throw new RuntimeException('GEMINI_API_KEY belum dikonfigurasi.');
        }

        $model = (string) config('arsify.ai.gemini_model', 'gemini-3.5-flash-lite');
        $baseUrl = rtrim((string) config('arsify.ai.gemini_base_url', 'https://generativelanguage.googleapis.com/v1beta'), '/');

        $response = Http::timeout(60)
            ->post("{$baseUrl}/models/{$model}:generateContent?key={$apiKey}", [
                'contents' => [
                    ['parts' => $parts],
                ],
                'generationConfig' => [
                    'temperature' => 0.1,
                    'responseMimeType' => 'application/json',
                ],
            ]);

        if (! $response->successful()) {
            $apiError = $response->json('error.message');
            $detail = is_string($apiError) && $apiError !== '' ? ' - '.$apiError : '';

            throw new RuntimeException('Permintaan ke Gemini API gagal: HTTP '.$response->status().$detail);
        }

        $rawText = $response->json('candidates.0.content.parts.0.text');
        if (! is_string($rawText) || trim($rawText) === '') {
            throw new RuntimeException('Respons Gemini API kosong.');
        }

        $cleaned = trim(preg_replace('/^```json\s*|\s*```$/m', '', $rawText) ?? $rawText);
        $decoded = json_decode($cleaned, true);
        if (! is_array($decoded)) {
            throw new RuntimeException('Format JSON dari Gemini tidak valid.');
        }

        return [
            'letter_number' => $this->normalizeExtractedField($decoded['letter_number'] ?? null),
            'letter_date' => $this->normalizeExtractedField($decoded['letter_date'] ?? null),
            'sender' => $this->normalizeSenderField($decoded['sender'] ?? null),
            'subject' => $this->normalizeExtractedField($decoded['subject'] ?? null),
        ];
    }

    /**
     * Generate a vector embedding for semantic archive search.
     *
     * @return list<float>|null
     */
    public function embedText(string $text): ?array
    {
        $apiKey = (string) config('arsify.ai.gemini_api_key', '');
        if ($apiKey === '' || trim($text) === '') {
            return null;
        }

        $model = (string) config('arsify.ai.gemini_embedding_model', 'text-embedding-004');
        $baseUrl = rtrim((string) config('arsify.ai.gemini_base_url', 'https://generativelanguage.googleapis.com/v1beta'), '/');

        try {
            $response = Http::timeout(20)
                ->post("{$baseUrl}/models/{$model}:embedContent?key={$apiKey}", [
                    'model' => "models/{$model}",
                    'content' => [
                        'parts' => [
                            ['text' => mb_substr($text, 0, 8000)],
                        ],
                    ],
                ]);

            if (! $response->successful()) {
                return null;
            }

            $values = $response->json('embedding.values');
            if (! is_array($values) || $values === []) {
                return null;
            }

            return array_values(array_map(static fn (mixed $v): float => (float) $v, $values));
        } catch (Throwable) {
            return null;
        }
    }

    /**
     * Generate a grounded Indonesian RAG answer using retrieved archive documents.
     *
     * @param  array<int, array<string, mixed>>  $contexts
     * @param  array<int, array{role: string, content: string}>  $history
     */
    public function chatWithContext(string $question, array $contexts, array $history = []): string
    {
        if ($contexts === []) {
            return 'Maaf, saya tidak menemukan arsip surat atau disposisi yang relevan dan sesuai dengan hak akses Anda untuk pertanyaan tersebut.';
        }

        $apiKey = (string) config('arsify.ai.gemini_api_key', '');
        if ($apiKey === '') {
            return $this->buildOfflineContextSummary($question, $contexts);
        }

        $model = (string) config('arsify.ai.gemini_model', 'gemini-2.5-flash');
        $baseUrl = rtrim((string) config('arsify.ai.gemini_base_url', 'https://generativelanguage.googleapis.com/v1beta'), '/');

        $contextLines = [];
        foreach ($contexts as $idx => $ctx) {
            $num = $idx + 1;
            $typeLabel = (string) ($ctx['type_label'] ?? 'Arsip');
            $title = (string) ($ctx['title'] ?? '');
            $content = (string) ($ctx['snippet'] ?? '');
            $contextLines[] = "[{$num}] ({$typeLabel}) {$title}\nDetail: {$content}";
        }
        $contextBlock = implode("\n\n", $contextLines);

        $historyText = '';
        foreach (array_slice($history, -4) as $item) {
            $role = $item['role'] === 'assistant' ? 'Asisten' : 'Pengguna';
            $historyText .= "{$role}: {$item['content']}\n";
        }

        $prompt = <<<PROMPT
Anda adalah Asisten Arsip Cerdas ARSIFY AI untuk Sekretariat Utama.
Jawab pertanyaan pengguna dalam bahasa Indonesia secara ringkas, formal, dan akurat HANYA berdasarkan dokumen arsip terverifikasi di bawah ini.
Jangan mengarang nomor surat, tanggal, atau isi yang tidak ada di konteks. Sertakan nomor referensi seperti [1], [2] sesuai dokumen yang dirujuk.

Riwayat singkat:
{$historyText}

Konteks Dokumen Arsip:
{$contextBlock}

Pertanyaan Pengguna:
{$question}
PROMPT;

        try {
            $response = Http::timeout(30)
                ->post("{$baseUrl}/models/{$model}:generateContent?key={$apiKey}", [
                    'contents' => [
                        [
                            'parts' => [
                                ['text' => $prompt],
                            ],
                        ],
                    ],
                    'generationConfig' => [
                        'temperature' => 0.2,
                    ],
                ]);

            if ($response->successful()) {
                $answer = $this->completeAnswer($response->json('candidates.0'));
                if ($answer !== null) {
                    return $answer;
                }
            } else {
                Log::warning('Gemini chat gagal.', ['status' => $response->status()]);
            }
        } catch (Throwable $e) {
            Log::warning('Gemini chat error.', ['error' => $e->getMessage()]);
        }

        return $this->buildOfflineContextSummary($question, $contexts);
    }

    /**
     * Ambil teks jawaban yang utuh dari satu kandidat Gemini.
     *
     * Jawaban bisa terbagi ke beberapa `parts` (bagian "thought" diabaikan),
     * jadi semuanya digabung. Bila model berhenti bukan karena selesai
     * (SAFETY, RECITATION, dll.), teksnya bisa terpotong di tengah kalimat;
     * kembalikan null agar pemanggil memakai ringkasan arsip terstruktur.
     * MAX_TOKENS tetap dipakai dengan catatan bahwa jawaban dipersingkat.
     */
    private function completeAnswer(mixed $candidate): ?string
    {
        if (! is_array($candidate)) {
            return null;
        }

        $text = '';
        foreach ($candidate['content']['parts'] ?? [] as $part) {
            if (is_array($part) && ! ($part['thought'] ?? false) && is_string($part['text'] ?? null)) {
                $text .= $part['text'];
            }
        }
        $text = trim($text);
        $finish = (string) ($candidate['finishReason'] ?? 'STOP');

        if ($text === '' || ! in_array($finish, ['STOP', 'MAX_TOKENS'], true)) {
            Log::warning('Gemini chat: jawaban tidak lengkap, memakai ringkasan arsip.', [
                'finish_reason' => $finish,
                'length' => mb_strlen($text),
            ]);

            return null;
        }

        if ($finish === 'MAX_TOKENS') {
            $text .= "\n\n*(Jawaban dipersingkat karena terlalu panjang. Persempit pertanyaan untuk detail lebih lanjut.)*";
        }

        return $text;
    }

    /**
     * Sender often ends with a trailing comma when read from the signature block
     * (e.g. "Direktur Metodologi Statistik dan Sains Data,"), so trim it.
     *
     * @return array{value: ?string, confidence: float}
     */
    private function normalizeSenderField(mixed $field): array
    {
        $normalized = $this->normalizeExtractedField($field);

        if ($normalized['value'] !== null) {
            $normalized['value'] = rtrim($normalized['value'], " ,\t\n\r");
        }

        return $normalized;
    }

    /**
     * @return array{value: ?string, confidence: float}
     */
    private function normalizeExtractedField(mixed $field): array
    {
        if (! is_array($field)) {
            return ['value' => null, 'confidence' => 0.0];
        }

        $value = $field['value'] ?? null;
        $confidence = isset($field['confidence']) ? (float) $field['confidence'] : 0.0;

        return [
            'value' => is_string($value) && trim($value) !== '' ? trim($value) : null,
            'confidence' => max(0.0, min(1.0, $confidence)),
        ];
    }

    /**
     * @param  array<int, array<string, mixed>>  $contexts
     */
    private function buildOfflineContextSummary(string $question, array $contexts): string
    {
        $lines = ["Berikut arsip relevan yang ditemukan untuk pertanyaan \"{$question}\":"];

        foreach ($contexts as $idx => $ctx) {
            $num = $idx + 1;
            $type = (string) ($ctx['type_label'] ?? 'Dokumen');
            $title = (string) ($ctx['title'] ?? '-');
            $snippet = (string) ($ctx['snippet'] ?? '');
            $lines[] = "- [{$num}] **{$type}**: {$title} ({$snippet})";
        }

        $lines[] = "\nCatatan: Ringkasan disusun langsung dari indeks arsip lokal karena API key Gemini belum aktif pada environment ini.";

        return implode("\n", $lines);
    }
}
