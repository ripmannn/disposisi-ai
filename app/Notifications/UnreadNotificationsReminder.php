<?php

namespace App\Notifications;

use App\Models\User;
use App\Notifications\Concerns\SendsWebPush;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Notifications\Notification;

/**
 * Pengingat push untuk notifikasi yang belum dibaca. Hanya dikirim sebagai
 * Web Push (tidak disimpan ke database) agar tidak menambah tumpukan.
 */
class UnreadNotificationsReminder extends Notification implements ShouldQueue
{
    use Queueable, SendsWebPush;

    /**
     * @return list<string>
     */
    public function via(User $notifiable): array
    {
        if ($notifiable->unreadNotifications()->doesntExist()) {
            return [];
        }

        return $this->withWebPush($notifiable, []);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(User $notifiable): array
    {
        $count = $notifiable->unreadNotifications()->count();

        $latest = $notifiable->unreadNotifications()->latest()->first();

        /** @var array<string, mixed> $data */
        $data = $latest instanceof DatabaseNotification ? $latest->data : [];

        if ($count === 1) {
            return [
                'category' => 'unread_reminder',
                'title' => 'Belum dibaca: '.($data['title'] ?? 'Notifikasi'),
                'message' => (string) ($data['message'] ?? 'Ada notifikasi yang perlu ditindaklanjuti.'),
                'url' => $data['url'] ?? route('notifications.index'),
            ];
        }

        return [
            'category' => 'unread_reminder',
            'title' => "{$count} notifikasi belum dibaca",
            'message' => 'Terbaru: '.($data['message'] ?? $data['title'] ?? '-'),
            'url' => route('notifications.index'),
        ];
    }
}
