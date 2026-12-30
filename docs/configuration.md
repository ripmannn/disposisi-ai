# Konfigurasi & environment

Semua variabel dibaca dari `.env`. Referensi cepat beserta fungsinya:

## Aplikasi

| Variabel       | Default                 | Fungsi                                                            |
| -------------- | ----------------------- | ----------------------------------------------------------------- |
| `APP_NAME`     | `ARSIFY AI`             | Nama aplikasi                                                     |
| `APP_ENV`      | `local`                 | Lingkungan (`local`, `production`)                                |
| `APP_KEY`      | —                       | Kunci enkripsi; dibuat `php artisan key:generate` (**wajib**)     |
| `APP_DEBUG`    | `true`                  | Tampilkan detail error (matikan di produksi)                      |
| `APP_URL`      | `http://localhost:8000` | Base URL; dipakai untuk link di email/CLI                         |
| `SERVER_HOST`  | `127.0.0.1`             | Host `php artisan serve`                                          |
| `SERVER_PORT`  | `8000`                  | **Port** `php artisan serve` (terpisah dari `APP_URL`)            |
| `APP_LOCALE`   | `id`                    | Bahasa aplikasi                                                   |
| `APP_TIMEZONE` | `Asia/Jakarta`          | Zona waktu aplikasi (mempengaruhi `now()`, waktu simpan & tampil) |

> `APP_URL` dan `SERVER_PORT` harus menunjuk port yang sama. Mengubah `APP_URL`
> saja **tidak** memindahkan port server.

### Zona waktu

`config/app.php` membaca `APP_TIMEZONE` (default `Asia/Jakarta`). Waktu disimpan
sebagai datetime _wall-clock_ sesuai zona ini, bukan dikonversi ke UTC.

Konsekuensi: data lama yang tercatat saat aplikasi masih memakai `UTC` akan
terbaca ±7 jam lebih awal relatif terhadap data baru. Untuk basis data dev/demo
ini tidak masalah; untuk data produksi yang sudah berjalan, lakukan penyesuaian
data (`UPDATE ... +7 hour`) bersamaan dengan perubahan ini.

## Database

| Variabel                                           | Fungsi                                                  |
| -------------------------------------------------- | ------------------------------------------------------- |
| `DB_CONNECTION`                                    | Driver: `sqlite` (default), `mysql`, `mariadb`          |
| `DB_DATABASE`                                      | Path file (sqlite, boleh kosong = default) atau nama DB |
| `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD` | Hanya untuk MySQL/MariaDB                               |

Untuk SQLite biarkan `DB_DATABASE` **kosong/terkomentar** agar memakai
`database/database.sqlite`. Lihat [database.md](database.md).

## Sesi, cache, antrean

| Variabel           | Default    | Fungsi                                           |
| ------------------ | ---------- | ------------------------------------------------ |
| `SESSION_DRIVER`   | `database` | Penyimpanan sesi                                 |
| `CACHE_STORE`      | `database` | Penyimpanan cache                                |
| `QUEUE_CONNECTION` | `database` | Antrean job (AI, notifikasi, indexing)           |
| `FILESYSTEM_DISK`  | `local`    | Disk default (file surat = disk `local`, privat) |

Karena ketiganya memakai `database`, jalankan `php artisan migrate` sebelum
login, dan pastikan queue worker aktif.

## Inertia

| Variabel                  | Default | Fungsi                                                                                                          |
| ------------------------- | ------- | --------------------------------------------------------------------------------------------------------------- |
| `INERTIA_ENCRYPT_HISTORY` | `true`  | Enkripsi riwayat halaman di browser agar tombol Back setelah logout tidak menampilkan halaman lama. Butuh HTTPS |

Lihat [architecture.md](architecture.md) untuk cara kerjanya.

## AI & OCR

| Variabel                      | Default                 | Fungsi                                                                                                 |
| ----------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------ |
| `GEMINI_API_KEY`              | —                       | Kredensial Gemini (server-side). Kosong = fitur AI mode offline                                        |
| `GEMINI_MODEL`                | `gemini-3.5-flash-lite` | Model untuk ekstraksi & tanya-jawab                                                                    |
| `GEMINI_EMBEDDING_MODEL`      | `gemini-embedding-001`  | Model embedding pencarian semantik                                                                     |
| `TESSERACT_BINARY`            | `tesseract`             | Nama/path binary OCR                                                                                   |
| `PDFTOPPM_BINARY`             | `pdftoppm`              | Konversi PDF scan → gambar                                                                             |
| `PDFTOTEXT_BINARY`            | `pdftotext`             | Ambil teks PDF digital                                                                                 |
| `ARSIFY_MAX_FILE_SIZE_MB`     | `10`                    | Batas ukuran berkas unggahan                                                                           |
| `ARSIFY_MAX_PDF_PAGES`        | `10`                    | Batas jumlah halaman PDF                                                                               |
| `ARSIFY_BLOCK_CONFIDENTIAL`   | `true`                  | Larang dokumen _Rahasia / Sangat Rahasia_ diproses AI                                                  |
| `ARSIFY_AI_USE_VISION`        | `false`                 | `true` = kirim gambar/PDF langsung ke Gemini (vision); `false` (default) = hanya pakai hasil OCR lokal |
| `ARSIFY_AI_CHAT_PER_MINUTE`   | `10`                    | Batas pertanyaan Tanya AI per pengguna per menit (lebih dari itu → HTTP 429)                           |
| `ARSIFY_AI_CHAT_PER_DAY`      | `200`                   | Batas pertanyaan Tanya AI per pengguna per hari, untuk mengendalikan biaya Gemini                      |
| `ARSIFY_AUTO_INDEX_ON_SEARCH` | `false`                 | (Demo) auto-index saat pencarian kosong — jangan di produksi                                           |

### Gemini

1. Buka <https://aistudio.google.com/apikey>, login, buat **API key**.
2. Isi `GEMINI_API_KEY` di `.env`.
3. `php artisan config:clear` lalu `php artisan arsify:index-archive`.

Catatan privasi: pada free tier Gemini, data yang dikirim **dapat** dipakai
Google untuk memperbaiki produk. Untuk data dinas, aktifkan billing atau pakai
Vertex AI, dan **selalu** biarkan `ARSIFY_BLOCK_CONFIDENTIAL=true`.

## Mail (notifikasi email)

| Variabel                              | Default             | Fungsi                             |
| ------------------------------------- | ------------------- | ---------------------------------- |
| `MAIL_MAILER`                         | `log`               | `log` (tulis ke log), `smtp`, dsb. |
| `MAIL_HOST`, `MAIL_PORT`              | `127.0.0.1`, `2525` | Server SMTP                        |
| `MAIL_USERNAME`, `MAIL_PASSWORD`      | —                   | Kredensial SMTP                    |
| `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME` | —                   | Pengirim                           |

Selama `MAIL_MAILER=log`, notifikasi email hanya tertulis di
`storage/logs/laravel.log`.

## SSO BPS

| Variabel                                                             | Fungsi                                         |
| -------------------------------------------------------------------- | ---------------------------------------------- |
| `BPS_SSO_ENABLED`                                                    | Aktifkan login SSO (`false` default)           |
| `BPS_SSO_CLIENT_ID`, `BPS_SSO_CLIENT_SECRET`                         | Kredensial OAuth                               |
| `BPS_SSO_REDIRECT_URI`                                               | Harus sama dengan yang terdaftar di server BPS |
| `BPS_SSO_AUTHORIZE_URL`, `BPS_SSO_TOKEN_URL`, `BPS_SSO_USERINFO_URL` | Endpoint OAuth                                 |

## Frontend

| Variabel        | Fungsi                                                |
| --------------- | ----------------------------------------------------- |
| `VITE_APP_NAME` | Nama aplikasi di judul halaman (di-inject saat build) |
