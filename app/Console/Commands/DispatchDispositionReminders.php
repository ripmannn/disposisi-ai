<?php

namespace App\Console\Commands;

use App\Enums\DispositionStatus;
use App\Models\Disposition;
use App\Notifications\DispositionDueSoonNotification;
use Illuminate\Console\Command;
use Symfony\Component\Console\Attribute\AsCommand;

#[AsCommand(name: 'arsify:notify-disposition-due')]
class DispatchDispositionReminders extends Command
{
    protected $signature = 'arsify:notify-disposition-due {--days=1 : Berapa hari sebelum tenggat pengingat dikirim}';

    protected $description = 'Kirim pengingat kepada penerima disposisi yang tenggatnya dekat atau sudah lewat.';

    public function handle(): int
    {
        $target = now()->addDays((int) $this->option('days'))->toDateString();
        $sent = 0;

        Disposition::query()
            ->whereNotNull('due_date')
            ->whereDate('due_date', '<=', $target)
            ->where('status', '!=', DispositionStatus::Completed->value)
            ->with(['recipients.user'])
            ->chunkById(100, function ($dispositions) use (&$sent): void {
                foreach ($dispositions as $disposition) {
                    foreach ($disposition->recipients as $recipient) {
                        if ($recipient->user === null || $recipient->status === DispositionStatus::Completed) {
                            continue;
                        }

                        $recipient->user->notify(new DispositionDueSoonNotification($disposition));
                        $sent++;
                    }
                }
            });

        $this->info("Pengingat disposisi terkirim: {$sent}.");

        return self::SUCCESS;
    }
}
