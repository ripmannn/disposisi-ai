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
 * Notifies a user that they have been assigned a new disposition to act on.
 */
class DispositionAssignedNotification extends Notification implements ShouldQueue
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
        return [
            'category' => 'disposition_assigned',
            'title' => 'Disposisi Baru',
            'message' => "Anda menerima disposisi {$this->disposition->disposition_number} untuk ditindaklanjuti.",
            'url' => route('dispositions.show', $this->disposition),
            'disposition_number' => $this->disposition->disposition_number,
        ];
    }

    public function toMail(User $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("Disposisi Baru: {$this->disposition->disposition_number}")
            ->greeting('Halo '.$notifiable->name.',')
            ->line("Anda menerima disposisi {$this->disposition->disposition_number}.")
            ->line('Instruksi: '.$this->disposition->instruction)
            ->action('Buka Disposisi', route('dispositions.show', $this->disposition))
            ->line('Mohon segera ditindaklanjuti.');
    }
}
