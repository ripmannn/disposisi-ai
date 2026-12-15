# ARSIFY AI

Sistem manajemen persuratan dan disposisi untuk Sekretariat Utama BPS, dengan
asisten arsip berbasis AI (OCR + pencarian semantik).

Aplikasi ini adalah **satu aplikasi Laravel** yang UI-nya dibangun dengan React
melalui Inertia.js. Tidak ada pemisahan repo frontend/backend.

## Teknologi

| Lapisan             | Teknologi                            |
| ------------------- | ------------------------------------ |
| Backend             | Laravel 13 (PHP ^8.3)                |
| Frontend            | React 19 + Inertia 3, Tailwind CSS 4 |
| Bundler             | Vite (via `vite-plus` / `vp`)        |
| Database (default)  | SQLite (MySQL/MariaDB opsional)      |
| AI/OCR              | Gemini API, Tesseract OCR, Poppler   |
| Queue/Cache/Session | Driver `database`                    |

## Mulai cepat

```bash
composer install
cp .env.example .env
php artisan key:generate
npm install
php artisan migrate --seed
composer dev
```

Buka `http://localhost:8000`. Akun demo (semua password `password`):

- `superadmin@arsify.go.id` — Super Admin
- `sekretaris@arsify.go.id` — Sekretaris
- `kepala-biro@arsify.go.id` — Kepala Biro
- `pegawai@arsify.go.id` — Pegawai

> Ketua Tim: 21 akun (mis. `maya.rachmawati@arsify.go.id`), semua password `password`.

Panduan lengkap ada di [`docs/getting-started.md`](docs/getting-started.md).

## Perintah yang sering dipakai

```bash
composer dev                       # server + queue worker + log + Vite dalam satu terminal
php artisan migrate --seed         # buat tabel + data demo
npm run build                      # build aset untuk produksi
php artisan test                   # jalankan test suite
composer lint                      # perbaiki format kode PHP (Pint)
composer types:check               # analisis statis PHPStan
npm run check                      # lint + format frontend
php artisan arsify:index-archive   # bangun ulang indeks pencarian semantik AI
php artisan schedule:work          # jalankan penjadwal pengingat (dev)
```

## Dokumentasi

Semua dokumentasi ada di folder [`docs/`](docs/README.md):

- [Arsitektur](docs/architecture.md)
- [Getting started](docs/getting-started.md)
- [Konfigurasi & environment](docs/configuration.md)
- [Database](docs/database.md)
- [RBAC / hak akses](docs/rbac.md)
- Alur: [surat masuk](docs/flows/incoming-letters.md), [disposisi](docs/flows/dispositions.md), [AI/OCR/pencarian](docs/flows/ai-ocr-search.md), [penomoran](docs/flows/numbering.md)
- [Notifikasi & pengingat](docs/notifications.md)
- [Testing](docs/testing.md)
- [Deployment](docs/deployment.md)
- [Kontribusi](docs/contributing.md)
- [Roadmap](docs/roadmap.md)

## Lisensi

Internal — Badan Pusat Statistik.
