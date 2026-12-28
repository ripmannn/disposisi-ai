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
 * Memberi tahu Kepala Biro & Sekretaris bahwa semua Ketua Tim tujuan sudah
 * ACC sehingga disposisi selesai.
 */
class DispositionCompletedNotification extends Notification implements ShouldQueue
{
    use Queueable, SendsWebPush;

    public function __construct(
        public readonly Disposition $disposition,
    ) {
        // Dikirim dari dalam transaksi ACC: tunggu commit agar tidak terkirim
        // bila transaksi dibatalkan.
        $this->afterCommit();
    }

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
            'category' => 'disposition_completed',
            'title' => 'Disposisi Selesai',
            'message' => "Semua Ketua Tim sudah ACC disposisi {$this->disposition->disposition_number}.",
            'url' => route('dispositions.show', $this->disposition),
            'disposition_number' => $this->disposition->disposition_number,
        ];
    }

    public function toMail(User $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("Disposisi Selesai: {$this->disposition->disposition_number}")
            ->greeting('Halo '.$notifiable->name.',')
            ->line("Semua Ketua Tim tujuan sudah ACC disposisi {$this->disposition->disposition_number}.")
            ->line('Instruksi: '.$this->disposition->instruction)
            ->action('Buka Disposisi', route('dispositions.show', $this->disposition));
    }
}
