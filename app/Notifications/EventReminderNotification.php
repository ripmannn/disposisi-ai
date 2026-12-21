<?php

namespace App\Notifications;

use App\Models\Event;
use App\Models\User;
use App\Notifications\Concerns\SendsWebPush;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Reminder for an upcoming meeting/activity the user participates in.
 */
class EventReminderNotification extends Notification implements ShouldQueue
{
    use Queueable, SendsWebPush;

    public function __construct(
        public readonly Event $event,
    ) {}

    /**
     * @return list<string>
     */
    public function via(User $notifiable): array
    {
        return $this->withWebPush($notifiable, ['database', 'mail']);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(User $notifiable): array
    {
        return [
            'category' => 'event_reminder',
            'title' => 'Pengingat Jadwal Kegiatan',
            'message' => "Kegiatan \"{$this->event->title}\" dijadwalkan {$this->event->start_at->format('d M Y H:i')}.",
            'url' => route('events.index'),
            'event_id' => $this->event->id,
            'start_at' => $this->event->start_at->toIso8601String(),
        ];
    }

    public function toMail(User $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("Pengingat Kegiatan: {$this->event->title}")
            ->greeting('Halo '.$notifiable->name.',')
            ->line("Anda terdaftar pada kegiatan \"{$this->event->title}\".")
            ->line('Waktu: '.$this->event->start_at->format('d M Y H:i').' - '.$this->event->end_at->format('H:i'))
            ->line('Lokasi: '.($this->event->location ?? '-'))
            ->action('Lihat Jadwal Kegiatan', route('events.index'))
            ->line('Terima kasih.');
    }
}
