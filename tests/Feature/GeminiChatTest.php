<?php

use App\Services\GeminiService;
use Illuminate\Support\Facades\Http;

beforeEach(function (): void {
    config(['arsify.ai.gemini_api_key' => 'test-key']);
});

/**
 * @param  list<array<string, mixed>>  $parts
 */
function fakeGeminiChat(array $parts, string $finishReason = 'STOP'): void
{
    Http::fake([
        '*' => Http::response([
            'candidates' => [[
                'content' => ['parts' => $parts],
                'finishReason' => $finishReason,
            ]],
        ], 200),
    ]);
}

function askGemini(): string
{
    return app(GeminiService::class)->chatWithContext('Surat dari Bappenas?', [[
        'type_label' => 'Surat Masuk',
        'title' => 'UND-412/BAPPENAS/08/2026 — Undangan Rapat',
        'snippet' => 'Pengirim: Bappenas',
    ]]);
}

test('jawaban yang terbagi ke beberapa part digabung utuh, part thought diabaikan', function () {
    fakeGeminiChat([
        ['text' => 'rencana internal', 'thought' => true],
        ['text' => 'Berdasarkan arsip, '],
        ['text' => 'ada satu surat dari Bappenas [1].'],
    ]);

    expect(askGemini())->toBe('Berdasarkan arsip, ada satu surat dari Bappenas [1].');
});

test('jawaban yang berhenti tidak wajar diganti ringkasan arsip, bukan potongan teks', function () {
    fakeGeminiChat([['text' => 'Berdasarkan ars']], 'SAFETY');

    expect(askGemini())
        ->not->toBe('Berdasarkan ars')
        ->toContain('UND-412/BAPPENAS/08/2026');
});

test('jawaban yang mencapai batas panjang tetap dipakai dengan catatan', function () {
    fakeGeminiChat([['text' => 'Daftar surat: [1] UND-412']], 'MAX_TOKENS');

    expect(askGemini())
        ->toStartWith('Daftar surat: [1] UND-412')
        ->toContain('Jawaban dipersingkat');
});
