<?php

namespace App\Jobs;

use App\Services\SemanticSearchService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/**
 * Rebuild the semantic-search embedding for a single archived document.
 *
 * Indexing calls the Gemini embedding API, so it must never run inline with a
 * web request. Controllers dispatch this job instead of touching
 * SemanticSearchService synchronously.
 */
class IndexDocumentJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /**
     * @param  string  $documentType  one of: incoming_letter, outgoing_letter, disposition
     */
    public function __construct(
        public readonly string $documentType,
        public readonly int $documentId,
    ) {}

    /**
     * @return list<int>
     */
    public function backoff(): array
    {
        return [10, 30, 60];
    }

    public function handle(SemanticSearchService $semanticSearch): void
    {
        $semanticSearch->indexDocument($this->documentType, $this->documentId);
    }
}
