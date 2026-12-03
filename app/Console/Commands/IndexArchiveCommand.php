<?php

namespace App\Console\Commands;

use App\Services\SemanticSearchService;
use Illuminate\Console\Command;
use Symfony\Component\Console\Attribute\AsCommand;

#[AsCommand(name: 'arsify:index-archive')]
class IndexArchiveCommand extends Command
{
    protected $signature = 'arsify:index-archive';

    protected $description = 'Bangun ulang indeks embedding arsip (surat & disposisi) untuk pencarian semantik Tanya AI.';

    public function handle(SemanticSearchService $semanticSearch): int
    {
        if ((string) config('arsify.ai.gemini_api_key', '') === '') {
            $this->warn('GEMINI_API_KEY belum diatur. Indeks akan dibuat tanpa vektor (hanya pencarian kata kunci).');
        }

        $this->info('Membangun indeks arsip...');

        $count = $semanticSearch->backfillArchive();

        $this->info("Selesai. {$count} dokumen diproses.");

        return self::SUCCESS;
    }
}
