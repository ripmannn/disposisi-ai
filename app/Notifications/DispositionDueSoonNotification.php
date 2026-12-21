<?php

namespace App\Notifications;

use App\Models\Disposition;
use App\Models\User;
use App\Notifications\Concerns\SendsWebPush;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Reminder for a disposition whose due date is near or already passed.
 */
class DispositionDueSoonNotification extends Notification implements ShouldQueue
{
    use Queueable, SendsWebPush;

    public function __construct(
        public readonly Disposition $disposition,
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
        $due = $this->disposition->due_date?->format('d M Y') ?? '-';

        return [
            'category' => 'disposition_due',
            'title' => 'Pengingat Tenggat Disposisi',
            'message' => "Disposisi {$this->disposition->disposition_number} memiliki tenggat {$due}.",
            'url' => route('dispositions.show', $this->disposition),
            'disposition_number' => $this->disposition->disposition_number,
            'due_date' => $this->disposition->due_date?->format('Y-m-d'),
        ];
    }

    public function toMail(User $notifiable): MailMessage
    {
        $due = $this->disposition->due_date?->format('d M Y') ?? '-';

        return (new MailMessage)
            ->subject("Pengingat Disposisi: {$this->disposition->disposition_number}")
            ->greeting('Halo '.$notifiable->name.',')
            ->line("Disposisi {$this->disposition->disposition_number} memiliki tenggat {$due} dan belum selesai.")
            ->action('Buka Disposisi', route('dispositions.show', $this->disposition))
            ->line('Mohon segera ditindaklanjuti.');
    }
}
