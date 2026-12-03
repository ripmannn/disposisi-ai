<?php

namespace App\Console\Commands;

use App\Models\Event;
use App\Notifications\EventReminderNotification;
use Illuminate\Console\Command;
use Symfony\Component\Console\Attribute\AsCommand;

#[AsCommand(name: 'arsify:notify-event-reminder')]
class DispatchEventReminders extends Command
{
    protected $signature = 'arsify:notify-event-reminder {--days=1 : Berapa hari sebelum kegiatan pengingat dikirim}';

    protected $description = 'Kirim pengingat kepada peserta kegiatan yang akan berlangsung.';

    public function handle(): int
    {
        $target = now()->addDays((int) $this->option('days'))->toDateString();
        $sent = 0;

        Event::query()
            ->whereDate('start_at', $target)
            ->with('participants')
            ->chunkById(100, function ($events) use (&$sent): void {
                foreach ($events as $event) {
                    foreach ($event->participants as $participant) {
                        $participant->notify(new EventReminderNotification($event));
                        $sent++;
                    }
                }
            });

        $this->info("Pengingat kegiatan terkirim: {$sent}.");

        return self::SUCCESS;
    }
}
