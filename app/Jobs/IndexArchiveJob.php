<?php

namespace App\Jobs;

use App\Services\SemanticSearchService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/**
 * Backfill the semantic-search index for every archived document.
 *
 * Run once after a fresh import/seed, or whenever the embedding model changes
 * and previously stored vectors must be regenerated. Prefer the
 * `arsify:index-archive` Artisan command for interactive use.
 */
class IndexArchiveJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    /** Embedding the whole archive can take a while, so allow a long timeout. */
    public int $timeout = 1800;

    public function handle(SemanticSearchService $semanticSearch): void
    {
        $semanticSearch->backfillArchive();
    }
}
