<?php

namespace App\Notifications;

use App\Models\User;
use App\Notifications\Concerns\SendsWebPush;
use Illuminate\Notifications\Notification;

/**
 * Notifikasi uji coba untuk memastikan Web Push di perangkat berfungsi.
 * Dikirim langsung (tanpa antrean) agar bisa dites tanpa queue worker.
 */
class TestPushNotification extends Notification
{
    use SendsWebPush;

    /**
     * @return list<string>
     */
    public function via(User $notifiable): array
    {
        return $this->withWebPush($notifiable, []);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(User $notifiable): array
    {
        return [
            'category' => 'test_push',
            'title' => 'Tes Notifikasi ARSIFY',
            'message' => 'Notifikasi perangkat sudah aktif. Anda akan menerima pemberitahuan disposisi di sini.',
            'url' => route('notifications.index'),
        ];
    }
}
