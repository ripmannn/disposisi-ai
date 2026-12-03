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

## 8. Checklist sebelum go-live

- [ ] `APP_DEBUG=false`, `APP_ENV=production`
- [ ] HTTPS aktif
- [ ] `APP_URL` sesuai domain
- [ ] Queue worker aktif & dipantau
- [ ] Cron `schedule:run` terpasang
- [ ] `ARSIFY_BLOCK_CONFIDENTIAL=true`
- [ ] Backup database & `storage/app/private` terjadwal
- [ ] `php artisan arsify:index-archive` sudah dijalankan
- [ ] SMTP diuji (kirim notifikasi percobaan)

Lihat juga [roadmap.md](roadmap.md) untuk pekerjaan operasional yang belum
selesai (backup otomatis, observability).
