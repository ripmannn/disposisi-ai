<?php

namespace App\Services;

use App\Enums\IncomingLetterStatus;
use App\Jobs\IndexArchiveJob;
use App\Models\Disposition;
use App\Models\DocumentEmbedding;
use App\Models\IncomingLetter;
use App\Models\OutgoingLetter;
use App\Models\User;
use Illuminate\Support\Str;

class SemanticSearchService
{
    public function __construct(
        private readonly GeminiService $geminiService,
    ) {}

    public function indexIncomingLetter(IncomingLetter $letter): void
    {
        if ($letter->status !== IncomingLetterStatus::Final) {
            DocumentEmbedding::query()
                ->where('document_type', 'incoming_letter')
                ->where('document_id', $letter->id)
                ->delete();

            return;
        }

        $title = trim(($letter->letter_number ?? $letter->agenda_number ?? 'Surat Masuk').' — '.($letter->subject ?? ''));
        $content = implode("\n", [
            'Jenis: Surat Masuk',
            'Nomor Agenda: '.($letter->agenda_number ?? ''),
            'Nomor Surat: '.($letter->letter_number ?? ''),
            'Tanggal Surat: '.($letter->letter_date?->format('Y-m-d') ?? ''),
            'Tanggal Terima: '.($letter->received_date?->format('Y-m-d') ?? ''),
            'Pengirim: '.($letter->sender ?? ''),
            'Perihal: '.($letter->subject ?? ''),
            'Urgensi: '.$letter->urgency->value,
        ]);

        DocumentEmbedding::query()->updateOrCreate(
            ['document_type' => 'incoming_letter', 'document_id' => $letter->id],
            [
                'title' => Str::limit($title, 250),
                'content' => $content,
                'metadata' => [
                    'urgency' => $letter->urgency->value,
                    'is_confidential' => $letter->isConfidential(),
                    'date' => $letter->letter_date?->format('Y-m-d'),
                    'sender' => $letter->sender,
                    'created_by' => $letter->created_by,
                ],
                'embedding' => $this->geminiService->embedText($content),
                'created_at' => now(),
            ],
        );
    }

    public function indexOutgoingLetter(OutgoingLetter $letter): void
    {
        $letter->loadMissing(['classification', 'manuscriptType', 'letterLevel']);

        $title = trim($letter->letter_number.' — '.$letter->subject);
        $content = implode("\n", [
            'Jenis: Surat Keluar',
            'Nomor Surat: '.$letter->letter_number,
            'Tanggal Surat: '.$letter->letter_date->format('Y-m-d'),
            'Tujuan: '.$letter->recipient,
            'Perihal: '.$letter->subject,
            'Jenis Naskah: '.($letter->manuscriptType !== null ? $letter->manuscriptType->name : ''),
            'Tingkatan: '.($letter->letterLevel !== null ? $letter->letterLevel->name : ''),
            'Klasifikasi: '.($letter->classification !== null ? $letter->classification->code.' '.$letter->classification->name : ''),
            'Catatan: '.($letter->notes ?? ''),
        ]);

        DocumentEmbedding::query()->updateOrCreate(
            ['document_type' => 'outgoing_letter', 'document_id' => $letter->id],
            [
                'title' => Str::limit($title, 250),
                'content' => $content,
                'metadata' => [
                    'urgency' => $letter->letterLevel !== null ? $letter->letterLevel->name : 'Biasa',
                    'is_confidential' => $letter->letterLevel?->code === 'R',
                    'date' => $letter->letter_date->format('Y-m-d'),
                    'recipient' => $letter->recipient,
                    'created_by' => $letter->created_by,
                ],
                'embedding' => $this->geminiService->embedText($content),
                'created_at' => now(),
            ],
        );
    }

    public function indexDisposition(Disposition $disposition): void
    {
        $disposition->loadMissing(['incomingLetter', 'recipients.user']);

        $recipientNames = $disposition->recipients
            ->map(static fn ($r): string => $r->user !== null ? $r->user->name : '')
            ->filter()
            ->implode(', ');

        $incoming = $disposition->incomingLetter;
        $title = trim($disposition->disposition_number.' — '.($incoming !== null ? ($incoming->subject ?? 'Disposisi') : 'Disposisi'));
        $content = implode("\n", [
            'Jenis: Disposisi',
            'Nomor Disposisi: '.$disposition->disposition_number,
            'Surat Terkait: '.($incoming !== null ? ($incoming->letter_number ?? '') : ''),
            'Pengirim Surat: '.($incoming !== null ? ($incoming->sender ?? '') : ''),
            'Perihal Surat: '.($incoming !== null ? ($incoming->subject ?? '') : ''),
            'Instruksi: '.$disposition->instruction,
            'Penerima: '.$recipientNames,
            'Status: '.$disposition->status->value,
        ]);

        DocumentEmbedding::query()->updateOrCreate(
            ['document_type' => 'disposition', 'document_id' => $disposition->id],
            [
                'title' => Str::limit($title, 250),
                'content' => $content,
                'metadata' => [
                    'is_confidential' => $disposition->incomingLetter?->isConfidential() ?? false,
                    'recipient_ids' => $disposition->recipients->pluck('user_id')->values()->all(),
                    'created_by' => $disposition->created_by,
                ],
                'embedding' => $this->geminiService->embedText($content),
                'created_at' => now(),
            ],
        );
    }

    /**
     * Search archived documents with permission-aware filtering and hybrid semantic + keyword scoring.
     *
     * @return list<array<string, mixed>>
     */
    public function search(string $query, User $user, int $limit = 5): array
    {
        if (config('arsify.indexing.auto_index_on_search', false) && ! DocumentEmbedding::query()->exists()) {
            IndexArchiveJob::dispatch();
        }

        $canSearchConfidential = $user->hasPermission('ai_assistant.search_confidential');
        $isPegawaiOnly = $user->hasRole('pegawai') && ! $user->hasPermission('dispositions.create');

        $queryEmbedding = $this->geminiService->embedText($query);
        $tokens = $this->tokenize($query);

        $candidates = DocumentEmbedding::query()->get();
        $scored = [];

        foreach ($candidates as $doc) {
            $meta = $doc->metadata ?? [];
            $isConfidential = (bool) ($meta['is_confidential'] ?? false);

            if ($isConfidential && ! $canSearchConfidential) {
                continue;
            }

            if ($doc->document_type === 'disposition' && $isPegawaiOnly) {
                $recipientIds = is_array($meta['recipient_ids'] ?? null) ? $meta['recipient_ids'] : [];
                $createdBy = (int) ($meta['created_by'] ?? 0);
                if (! in_array($user->id, $recipientIds, true) && $createdBy !== $user->id) {
                    continue;
                }
            }

            $keywordScore = $this->computeKeywordScore($tokens, $doc->title.' '.$doc->content);
            $semanticScore = ($queryEmbedding !== null && is_array($doc->embedding) && $doc->embedding !== [])
                ? $this->cosineSimilarity($queryEmbedding, $doc->embedding)
                : 0.0;

            $combinedScore = ($semanticScore * 0.65) + ($keywordScore * 0.35);

            if ($combinedScore <= 0.05 && $keywordScore === 0.0) {
                continue;
            }

            $scored[] = [
                'document_type' => $doc->document_type,
                'document_id' => $doc->document_id,
                'type_label' => match ($doc->document_type) {
                    'incoming_letter' => 'Surat Masuk',
                    'outgoing_letter' => 'Surat Keluar',
                    'disposition' => 'Disposisi',
                    default => 'Arsip',
                },
                'title' => $doc->title,
                'snippet' => Str::limit(str_replace("\n", ' | ', $doc->content), 220),
                'url' => match ($doc->document_type) {
                    'incoming_letter' => "/incoming-letters/{$doc->document_id}",
                    'outgoing_letter' => "/outgoing-letters/{$doc->document_id}",
                    'disposition' => "/dispositions/{$doc->document_id}",
                    default => '/dashboard',
                },
                'score' => round($combinedScore, 4),
            ];
        }

        usort($scored, static fn (array $a, array $b): int => $b['score'] <=> $a['score']);

        return array_slice($scored, 0, $limit);
    }

    /**
     * Rebuild the semantic index for a single document (used by queued jobs).
     */
    public function indexDocument(string $documentType, int $documentId): void
    {
        $document = match ($documentType) {
            'incoming_letter' => IncomingLetter::query()->find($documentId),
            'outgoing_letter' => OutgoingLetter::query()->find($documentId),
            'disposition' => Disposition::query()->find($documentId),
            default => null,
        };

        if ($document === null) {
            $this->forget($documentType, $documentId);

            return;
        }

        if ($document instanceof IncomingLetter) {
            $this->indexIncomingLetter($document);
        } elseif ($document instanceof OutgoingLetter) {
            $this->indexOutgoingLetter($document);
        } elseif ($document instanceof Disposition) {
            $this->indexDisposition($document);
        }
    }

    /**
     * Drop the stored embedding for a document that no longer exists or must be hidden.
     */
    public function forget(string $documentType, int $documentId): void
    {
        DocumentEmbedding::query()
            ->where('document_type', $documentType)
            ->where('document_id', $documentId)
            ->delete();
    }

    /**
     * Rebuild the whole archive index. Intended for queued/console use only —
     * never call this from a web request. Returns the number of documents processed.
     */
    public function backfillArchive(): int
    {
        $count = 0;

        IncomingLetter::query()
            ->where('status', IncomingLetterStatus::Final->value)
            ->each(function (IncomingLetter $letter) use (&$count): void {
                $this->indexIncomingLetter($letter);
                $count++;
            });

        OutgoingLetter::query()
            ->each(function (OutgoingLetter $letter) use (&$count): void {
                $this->indexOutgoingLetter($letter);
                $count++;
            });

        Disposition::query()
            ->each(function (Disposition $disposition) use (&$count): void {
                $this->indexDisposition($disposition);
                $count++;
            });

        return $count;
    }

    /**
     * @return list<string>
     */
    private function tokenize(string $text): array
    {
        $stopWords = [
            'carikan', 'cari', 'tolong', 'yang', 'dari', 'untuk', 'pada', 'dengan', 'dan',
            'atau', 'di', 'ke', 'surat', 'apa', 'mana', 'tentang', 'apakah', 'ada',
        ];

        $words = preg_split('/[^\p{L}\p{N}]+/u', mb_strtolower($text), -1, PREG_SPLIT_NO_EMPTY) ?: [];

        return array_values(array_filter(
            array_unique($words),
            static fn (string $w): bool => mb_strlen($w) >= 2 && ! in_array($w, $stopWords, true),
        ));
    }

    /**
     * @param  list<string>  $tokens
     */
    private function computeKeywordScore(array $tokens, string $haystack): float
    {
        if ($tokens === []) {
            return 0.0;
        }

        $lower = mb_strtolower($haystack);
        $hits = 0;

        foreach ($tokens as $token) {
            if (str_contains($lower, $token)) {
                $hits++;
            }
        }

        return $hits / count($tokens);
    }

    /**
     * @param  list<float>  $a
     * @param  list<float>  $b
     */
    private function cosineSimilarity(array $a, array $b): float
    {
        $len = min(count($a), count($b));
        if ($len === 0) {
            return 0.0;
        }

        $dot = 0.0;
        $normA = 0.0;
        $normB = 0.0;

        for ($i = 0; $i < $len; $i++) {
            $dot += $a[$i] * $b[$i];
            $normA += $a[$i] * $a[$i];
            $normB += $b[$i] * $b[$i];
        }

        if ($normA <= 0.0 || $normB <= 0.0) {
            return 0.0;
        }

        return max(0.0, $dot / (sqrt($normA) * sqrt($normB)));
    }
}
