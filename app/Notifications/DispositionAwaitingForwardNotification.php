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
 * Notifies Sekretaris that a Kepala Biro disposal is waiting to be forwarded
 * to the selected Ketua Tim.
 */
class DispositionAwaitingForwardNotification extends Notification implements ShouldQueue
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
            'category' => 'disposition_awaiting_forward',
            'title' => 'Disposisi Perlu Diteruskan',
            'message' => "Disposisi {$this->disposition->disposition_number} dari Kepala Biro menunggu diteruskan ke Ketua Tim.",
            'url' => route('dispositions.show', $this->disposition),
            'disposition_number' => $this->disposition->disposition_number,
        ];
    }

    public function toMail(User $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("Disposisi Perlu Diteruskan: {$this->disposition->disposition_number}")
            ->greeting('Halo '.$notifiable->name.',')
            ->line("Kepala Biro telah memberi disposisi {$this->disposition->disposition_number}.")
            ->line('Instruksi: '.$this->disposition->instruction)
            ->action('Buka Disposisi', route('dispositions.show', $this->disposition))
            ->line('Mohon diteruskan ke Ketua Tim terkait.');
    }
}
