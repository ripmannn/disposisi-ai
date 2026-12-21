<?php

namespace App\Support;

use App\Models\User;
use App\Notifications\UnreadNotificationsReminder;

/**
 * Sapaan setelah login + pengingat notifikasi yang belum dibaca
 * (toast di aplikasi dan push ke perangkat yang berlangganan).
 */
class LoginWelcome
{
    public static function handle(User $user): string
    {
        $unread = $user->unreadNotifications()->count();
        $message = "Selamat datang, {$user->name}!";

        if ($unread === 0) {
            return $message;
        }

        // Buka dropdown bel otomatis di halaman pertama setelah login.
        session()->flash('open_notifications', true);

        if ($user->pushSubscriptions()->exists()) {
            $user->notify(new UnreadNotificationsReminder);
        }

        return "{$message} Anda punya {$unread} notifikasi belum dibaca.";
    }
}
