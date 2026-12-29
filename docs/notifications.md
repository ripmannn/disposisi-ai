# Notifikasi & Pengingat

Sistem menyediakan notifikasi **in-app** (tabel `notifications`), **email**, dan
**web push** (bila pengguna mengaktifkannya, lihat [pwa.md](pwa.md)), serta
pengingat terjadwal.

## Kanal

Kelas notifikasi ada di `app/Notifications/`:

| Notifikasi                               | Dipicu oleh                        | Kanal           |
| ---------------------------------------- | ---------------------------------- | --------------- |
| `DispositionAwaitingForwardNotification` | Kepala Biro membuat disposisi      | database + mail |
| `DispositionAssignedNotification`        | Sekretaris meneruskan ke Ketua Tim | database + mail |
| `DispositionCompletedNotification`       | Semua Ketua Tim tujuan sudah ACC   | database + mail |
| `DispositionDueSoonNotification`         | Perintah pengingat harian          | database + mail |
| `EventReminderNotification`              | Perintah pengingat harian          | database + mail |

Semua notifikasi `ShouldQueue`, jadi **butuh queue worker aktif**. Bila worker
mati, notifikasi tidak terkirim tanpa pesan error. Notifikasi disposisi juga
dikirim lewat web push (`SendsWebPush`) ke perangkat yang sudah berlangganan.

## Kapan dikirim

- **Menunggu diteruskan** — saat `DispositionController::store`, seluruh
  Sekretaris mendapat `DispositionAwaitingForwardNotification`.
- **Diteruskan** — saat `DispositionController::forward`, Ketua Tim yang dipilih
  mendapat `DispositionAssignedNotification`.
- **Penerima tambahan** — saat `DispositionController::update` menambahkan
  penerima baru (yang lama tidak dikirimi ulang).
- **Disposisi selesai** — saat ACC terakhir membuat tahap berubah menjadi `done`
  (`DispositionController::syncTeamProgress`), Kepala Biro dan Sekretaris aktif
  mendapat `DispositionCompletedNotification` (kategori `disposition_completed`).
  Dikirim hanya saat tahap **berubah** menjadi `done`, bukan setiap ACC, dan
  menunggu transaksi ACC tersimpan (`afterCommit`). Bila seorang Ketua Tim
  membatalkan ACC lalu ACC lagi, notifikasi terkirim sekali lagi.
- **Pengingat tenggat** — perintah `arsify:notify-disposition-due` mengirim ke
  penerima disposisi yang `due_date` ≤ besok dan statusnya belum selesai.
- **Pengingat kegiatan** — perintah `arsify:notify-event-reminder` mengirim ke
  peserta event yang mulai besok.

## Penjadwalan

Didefinisikan di `routes/console.php`:

```php
Schedule::command('arsify:notify-disposition-due')->dailyAt('07:00');
Schedule::command('arsify:notify-event-reminder')->dailyAt('07:00');
```

Di produksi, jalankan penjadwal:

```bash
php artisan schedule:work        # dev
# atau cron: * * * * * php artisan schedule:run
```

## Antarmuka in-app

- Menara lonceng di header (`AppLayout.tsx`) menampilkan jumlah belum dibaca.
- Jumlah dibagikan lewat Inertia (`HandleInertiaRequests` → `notifications.unread_count`).
- Halaman daftar: `/notifications` (`resources/js/pages/Notifications/Index.tsx`).
- Aksi: tandai satu dibaca (`POST /notifications/{id}/read`) dan tandai semua
  (`POST /notifications/read-all`).

## Email

Email mengikuti konfigurasi `MAIL_*`. Pada `MAIL_MAILER=log`, pesan tertulis ke
`storage/logs/laravel.log`. Untuk mengirim sungguhan, set konfigurasi SMTP di
`.env` (lihat [configuration.md](configuration.md#mail-notifikasi-email)).

## Menambah notifikasi baru

1. Buat class di `app/Notifications/` yang mengimplementasikan `ShouldQueue`,
   dengan `via()` mengembalikan `['database', 'mail']`.
2. `toArray()` untuk data in-app (sertakan `title`, `message`, `url`).
3. `toMail()` untuk versi email.
4. Kirim via `Notification::send($users, new YourNotification(...))` atau
   `$user->notify(...)`.
5. Jika terjadwal, buat perintah di `app/Console/Commands` dan daftarkan di
   `routes/console.php`.

> Tipe parameter `$notifiable` dideklarasikan sebagai `App\Models\User` agar
> analisis statis (PHPStan) mengetahui akses `$notifiable->name`.
