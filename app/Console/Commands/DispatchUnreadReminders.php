<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Notifications\UnreadNotificationsReminder;
use Illuminate\Console\Command;
use Symfony\Component\Console\Attribute\AsCommand;

#[AsCommand(name: 'arsify:notify-unread')]
class DispatchUnreadReminders extends Command
{
    protected $signature = 'arsify:notify-unread';

    protected $description = 'Kirim pengingat push harian ke pengguna yang masih punya notifikasi belum dibaca.';

    public function handle(): int
    {
        $sent = 0;

        User::query()
            ->where('is_active', true)
            ->whereHas('pushSubscriptions')
            ->whereHas('unreadNotifications')
            ->chunkById(100, function ($users) use (&$sent): void {
                foreach ($users as $user) {
                    $user->notify(new UnreadNotificationsReminder);
                    $sent++;
                }
            });

        $this->info("Pengingat notifikasi belum dibaca terkirim: {$sent}.");

        return self::SUCCESS;
    }
}
