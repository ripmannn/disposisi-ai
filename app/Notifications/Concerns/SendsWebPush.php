<?php

namespace App\Notifications\Concerns;

use App\Models\User;
use Illuminate\Notifications\Notification;
use NotificationChannels\WebPush\WebPushChannel;
use NotificationChannels\WebPush\WebPushMessage;

/**
 * Menambahkan kanal Web Push ke notifikasi yang sudah punya toArray().
 * Push hanya dikirim bila pengguna sudah mengaktifkan notifikasi perangkat
 * dan kunci VAPID sudah dikonfigurasi.
 */
trait SendsWebPush
{
    /**
     * @param  list<string>  $channels
     * @return list<string>
     */
    protected function withWebPush(User $notifiable, array $channels): array
    {
        if (filled(config('webpush.vapid.public_key')) && $notifiable->pushSubscriptions()->exists()) {
            $channels[] = WebPushChannel::class;
        }

        return $channels;
    }

    public function toWebPush(User $notifiable, Notification $notification): WebPushMessage
    {
        /** @var array<string, mixed> $data */
        $data = $this->toArray($notifiable);

        return (new WebPushMessage)
            ->title((string) ($data['title'] ?? config('app.name')))
            ->body((string) ($data['message'] ?? ''))
            ->icon('/icons/icon-192.png')
            ->badge('/icons/badge-96.png')
            ->data(['url' => $data['url'] ?? route('notifications.index')])
            ->options(['TTL' => 86400, 'urgency' => 'high']);
    }
}
