<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use RuntimeException;

class GeminiService
{
    /**
     * Extract structured letter metadata purely from OCR text (never raw files).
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
        $apiKey = (string) config('arsify.ai.gemini_api_key', '');
        if ($apiKey === '') {
            throw new RuntimeException('GEMINI_API_KEY belum dikonfigurasi.');
        }

        $model = (string) config('arsify.ai.gemini_model', 'gemini-2.5-flash');
        $baseUrl = rtrim((string) config('arsify.ai.gemini_base_url', 'https://generativelanguage.googleapis.com/v1beta'), '/');

        $prompt = <<<PROMPT
Anda adalah sistem ekstraksi metadata surat resmi instansi pemerintah Indonesia.
Dari teks OCR berikut, ekstrak 4 field:
1. letter_number (nomor surat)
2. letter_date (tanggal surat dalam format YYYY-MM-DD jika ditemukan, atau null)
3. sender (asal/pengirim surat)
4. subject (perihal/judul surat)

Kembalikan HANYA JSON valid dengan struktur persis:
{
  "letter_number": {"value": string|null, "confidence": number_0_to_1},
  "letter_date": {"value": "YYYY-MM-DD"|null, "confidence": number_0_to_1},
  "sender": {"value": string|null, "confidence": number_0_to_1},
  "subject": {"value": string|null, "confidence": number_0_to_1}
}

Teks OCR:
{$ocrText}
PROMPT;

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
            'sender' => $this->normalizeExtractedField($decoded['sender'] ?? null),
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
        } catch (\Throwable) {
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
                $answer = $response->json('candidates.0.content.parts.0.text');
                if (is_string($answer) && trim($answer) !== '') {
                    return trim($answer);
                }
            }
        } catch (\Throwable) {
            // Fall through to structured context summary.
        }

        return $this->buildOfflineContextSummary($question, $contexts);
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
