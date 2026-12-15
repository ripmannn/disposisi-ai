# Getting started

## Prasyarat

- **PHP 8.3+** dengan ekstensi: `mbstring`, `openssl`, `pdo`, `pdo_sqlite`,
  `zip`, `intl`, `bcmath`, `curl`, `gd`, `xml`, `sodium`.
- **Composer 2**
- **Node.js 22.13+** (dipakai `php artisan dev`) + npm
- Opsional (untuk fitur AI/OCR penuh):
    - **Tesseract OCR** + language pack `ind`/`eng`
    - **Poppler** (`pdftoppm`, `pdftotext`)
    - **Gemini API key** — lihat [configuration.md](configuration.md#gemini)

Contoh pemasangan di Fedora:

```bash
sudo dnf install php php-cli php-mbstring php-openssl php-pdo php-sqlite3 \
  php-zip php-intl php-bcmath php-curl php-gd php-xml php-sodium composer sqlite poppler-utils
sudo dnf install tesseract tesseract-langpack-ind tesseract-langpack-eng
```

## Langkah menjalankan

```bash
# 1. Dependency
composer install
npm install

# 2. Environment
cp .env.example .env
php artisan key:generate

# 3. Database (default SQLite; otomatis dibuat)
php artisan migrate --seed

# 4. Jalankan semua proses dev dalam satu terminal
composer dev
```

`composer dev` menjalankan `php artisan serve`, queue worker, log viewer (Pail),
dan Vite sekaligus.

Buka **http://localhost:8000**. Jika `APP_URL`/`SERVER_PORT` diubah, keduanya
harus konsisten (lihat [configuration.md](configuration.md)).

### Akun demo

Semua password `password`:

| Email                      | Peran       |
| -------------------------- | ----------- |
| `superadmin@arsify.go.id`  | Super Admin |
| `sekretaris@arsify.go.id`  | Sekretaris  |
| `kepala-biro@arsify.go.id` | Kepala Biro |
| `pegawai@arsify.go.id`     | Pegawai     |

> 21 akun **Ketua Tim** (mis. `maya.rachmawati@arsify.go.id`) juga dibuat oleh
> `KetuaTeamSeeder`, semuanya password `password`.

## Setelah seeding (penting untuk fitur AI)

Bangun indeks pencarian semantik agar "Tanya AI" bisa mencari arsip:

```bash
php artisan arsify:index-archive
```

Tanpa `GEMINI_API_KEY`, perintah tetap jalan tetapi hanya indeks kata kunci.

## Menjalankan manual (tanpa `composer dev`)

```bash
php artisan serve        # terminal 1
npm run dev              # terminal 2 (Vite, hot reload)
php artisan queue:listen # terminal 3 (WAJIB untuk AI/notifikasi/indexing)
php artisan schedule:work # terminal 4 (pengingat terjadwal, opsional)
```

## Verifikasi kualitas kode

```bash
composer lint        # perbaiki format PHP (Pint)
composer lint:check  # cek format PHP
composer types:check # PHPStan (level 7)
npm run check        # lint + format + tipe frontend
php artisan test     # test suite
composer ci:check    # semua di atas (seperti di CI)
```

## Troubleshooting umum

| Gejala                                      | Penyebab & solusi                                                |
| ------------------------------------------- | ---------------------------------------------------------------- |
| `No application encryption key`             | Belum `php artisan key:generate`                                 |
| Login gagal / "table not found"             | Belum `php artisan migrate --seed`                               |
| Ekstraksi AI tidak pernah selesai           | Queue worker tidak jalan → `php artisan queue:work`              |
| Pencarian AI kosong                         | Indeks belum dibangun → `php artisan arsify:index-archive`       |
| Halaman blank, request ke `127.0.0.1:13714` | SSR Inertia; abaikan di dev atau set `INERTIA_SSR_ENABLED=false` |
| Perubahan `.env` tidak terasa               | `php artisan config:clear` (bila pernah `config:cache`)          |
| PDF scan gagal diekstrak                    | Tesseract/Poppler belum terpasang                                |
