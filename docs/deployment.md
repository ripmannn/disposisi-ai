# Deployment (Produksi)

Ringkas: aplikasi memerlukan PHP-FPM + web server, database, queue worker
persisten, dan cron penjadwal.

## 1. Konfigurasi `.env`

```env
APP_ENV=production
APP_DEBUG=false
APP_URL=https://arsify.example.go.id
APP_KEY=...            # php artisan key:generate --force

DB_CONNECTION=mariadb
DB_HOST=127.0.0.1
DB_DATABASE=arsify
DB_USERNAME=arsify
DB_PASSWORD=...

QUEUE_CONNECTION=database
SESSION_DRIVER=database
CACHE_STORE=database

MAIL_MAILER=smtp
MAIL_HOST=...
MAIL_FROM_ADDRESS=no-reply@example.go.id

GEMINI_API_KEY=...
ARSIFY_BLOCK_CONFIDENTIAL=true
```

> Jangan pernah menaruh `.env` di version control. `.env` sudah di-`.gitignore`.

## 2. Bangun & migrasi

```bash
composer install --no-dev --optimize-autoloader
npm ci && npm run build
php artisan migrate --force
php artisan arsify:index-archive   # bangun indeks pencarian AI
php artisan optimize               # config+route+view cache
```

## 3. Web server

Arahkan document root ke folder `public/`. Contoh Nginx + PHP-FPM:

```nginx
server {
    listen 443 ssl;
    server_name arsify.example.go.id;
    root /var/www/arsify/public;

    index index.php;
    location / { try_files $uri $uri/ /index.php?$query_string; }
    location ~ \.php$ {
        fastcgi_pass unix:/run/php-fpm/www.sock;
        include fastcgi_params;
        fastcgi_param SCRIPT_FILENAME $realpath_root$fastcgi_script_name;
    }
    location ~ /\.(?!well-known).* { deny all; }
}
```

Jangan gunakan `php artisan serve` di produksi.

## 4. Queue worker (WAJIB)

AI, embedding, dan notifikasi berjalan di queue. Tanpa worker, fitur ini tidak
akan pernah selesai. Pakai Supervisor:

```ini
[program:arsify-worker]
command=php /var/www/arsify/artisan queue:work --sleep=3 --tries=3 --timeout=1200
autostart=true
autorestart=true
numprocs=2
user=www-data
redirect_stderr=true
stdout_logfile=/var/www/arsify/storage/logs/worker.log
stopwaitsecs=3600
```

## 5. Cron penjadwal

```cron
* * * * * cd /var/www/arsify && php artisan schedule:run >> /dev/null 2>&1
```

Menjalankan pengingat disposisi & kegiatan harian (lihat [notifications.md](notifications.md)).

## 6. Database produksi

```sql
CREATE DATABASE arsify CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'arsify'@'localhost' IDENTIFIED BY 'rahasia';
GRANT ALL PRIVILEGES ON arsify.* TO 'arsify'@'localhost';
FLUSH PRIVILEGES;
```

MySQL/MariaDB lebih cocok daripada SQLite untuk banyak pengguna bersamaan
(SQLite bersifat single-writer).

## 7. Hak akses folder

```bash
chown -R www-data:www-data storage bootstrap/cache
chmod -R 775 storage bootstrap/cache
```

## Prasyarat sistem: OCR & PDF

OCR/ekstraksi memakai **binary sistem**, bukan paket Composer/npm, jadi harus
terpasang di server produksi juga:

```bash
# Debian/Ubuntu
sudo apt-get install -y tesseract-ocr tesseract-ocr-ind tesseract-ocr-eng poppler-utils

# Fedora/RHEL
sudo dnf install -y tesseract tesseract-langpack-ind tesseract-langpack-eng poppler-utils
```

- **Tesseract** (+ language pack `ind` & `eng`) → baca teks dari gambar/scan.
- **Poppler** (`pdftoppm`, `pdftotext`) → render PDF ke gambar & ambil teks PDF digital.

Verifikasi:

```bash
tesseract --version && tesseract --list-langs   # harus memuat: ind, eng
which tesseract pdftoppm pdftotext
```

Bila binary tidak ada di PATH milik PHP-FPM/queue worker, set path absolut di
`.env` lalu cache ulang konfigurasi (`php artisan config:cache`):

```env
TESSERACT_BINARY=/usr/bin/tesseract
PDFTOPPM_BINARY=/usr/bin/pdftoppm
PDFTOTEXT_BINARY=/usr/bin/pdftotext
```

Aplikasi **tetap jalan** tanpa ini: tab OCR menampilkan peringatan, dan PDF
berbasis teks masih bisa dibaca (lewat `pdftotext` atau parser PHP); hanya OCR
gambar/scan yang gagal. Untuk lingkungan yang konsisten, cara paling rapi adalah
memanggang paket-paket ini ke **image Docker** (bila memakai Docker), sehingga
dev & produksi sama.

Catatan PHP-FPM: OCR lokal berjalan **sinkron** di request (timeout proses 45s per
gambar), jadi pastikan `request_terminate_timeout` dan `pm.max_children` memadai,
serta `upload_max_filesize`/`post_max_size` ≥ `ARSIFY_MAX_FILE_SIZE_MB`.

> CI/`composer ci:check` **tidak** membutuhkan Tesseract — test mem-mock
> `OcrService` (`tests/Feature/OcrLocalTest.php`).

## 8. Checklist sebelum go-live

- [ ] `APP_DEBUG=false`, `APP_ENV=production`
- [ ] HTTPS aktif (wajib juga untuk tombol Back aman & PWA)
- [ ] `APP_URL` sesuai domain
- [ ] Queue worker aktif & dipantau
- [ ] Cron `schedule:run` terpasang
- [ ] `ARSIFY_BLOCK_CONFIDENTIAL=true`
- [ ] Tesseract (+ `ind`/`eng`) & Poppler terpasang di server (`tesseract --list-langs`)
- [ ] `GEMINI_API_KEY` terisi (untuk mode AI) & `php artisan config:cache`
- [ ] Backup database & `storage/app/private` terjadwal
- [ ] `php artisan arsify:index-archive` sudah dijalankan
- [ ] SMTP diuji (kirim notifikasi percobaan)
- [ ] (Opsional) PWA disiapkan agar bisa dipasang sebagai ikon di HP — lihat
      [pwa.md](pwa.md)

Lihat juga [roadmap.md](roadmap.md) untuk pekerjaan operasional yang belum
selesai (backup otomatis, observability).
