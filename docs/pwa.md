# PWA & Shortcut Layar Utama

Panduan agar ARSIFY AI bisa dipasang sebagai **ikon di layar utama HP**
(Android & iPhone) dan terbuka seperti aplikasi (mode _standalone_, tanpa
address bar) — bukan sekadar bookmark biasa.

## Kenapa PWA (bukan bookmark)

Bookmark biasa selalu terbuka di dalam browser (ada address bar). Dengan
**PWA (Progressive Web App)**:

- ikon aplikasi muncul di layar utama (nama + logo),
- dibuka **tanpa address bar** (seperti app native),
- ada _splash screen_ dan warna tema,
- tidak perlu app store / Play Store.

Karena aplikasi di balik login, shortcut membuka app lalu langsung ke halaman
**login** bila pengguna belum masuk.

## Syarat

1. **HTTPS** saat live (PWA wajib HTTPS; `localhost` boleh untuk uji coba).
2. **`manifest.webmanifest`** yang valid (nama, ikon, `start_url`, display).
3. **Ikon 192×192 & 512×512** (PNG; 512 disarankan `purpose: maskable`).
4. **Service worker** terdaftar — syarat tombol **"Install"** muncul di
   Android/Chrome. (iOS/Safari tidak butuh service worker; cukup ikon Apple +
   meta.)
5. `APP_URL` di `.env` diset ke domain live.

> Ringkasnya: **Android** butuh manifest + service worker; **iOS** butuh
> `apple-touch-icon` + meta `apple-mobile-web-app-*`.

## Komponen yang disiapkan (file)

| Berkas                               | Isi                                                       |
| ------------------------------------ | --------------------------------------------------------- |
| `public/manifest.webmanifest`        | Metadata PWA (nama, ikon, warna, `start_url`, `display`)  |
| `public/images/icon-192.png`         | Ikon 192×192                                              |
| `public/images/icon-512.png`         | Ikon 512×512 (maskable)                                   |
| `public/images/apple-touch-icon.png` | Ikon 180×180 untuk iPhone                                 |
| `public/sw.js`                       | Service worker minimal (passthrough, tanpa cache agresif) |
| `resources/views/app.blade.php`      | `<link rel="manifest">` + meta tema & apple               |
| `resources/js/app.tsx`               | Registrasi service worker                                 |

## Contoh isi berkas

`public/manifest.webmanifest`:

```json
{
    "name": "ARSIFY AI",
    "short_name": "ARSIFY",
    "start_url": "/",
    "scope": "/",
    "display": "standalone",
    "background_color": "#f8fafc",
    "theme_color": "#153E7E",
    "icons": [
        {
            "src": "/images/icon-192.png",
            "sizes": "192x192",
            "type": "image/png"
        },
        {
            "src": "/images/icon-512.png",
            "sizes": "512x512",
            "type": "image/png",
            "purpose": "any maskable"
        }
    ]
}
```

Meta di `resources/views/app.blade.php` (di dalam `<head>`):

```blade
<link rel="manifest" href="/manifest.webmanifest">
<meta name="theme-color" content="#153E7E">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="ARSIFY AI">
```

> `theme_color` sebaiknya sama dengan warna navbar (`#153E7E`) agar bilah
> status HP menyatu dengan aplikasi.

Service worker minimal (agar Inertia tidak rusak karena cache usang) —
`public/sw.js`:

```js
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) =>
    event.waitUntil(self.clients.claim()),
);
// Aktifkan listener fetch (syarat installability) tanpa caching HTML Inertia.
self.addEventListener('fetch', () => {});
```

Registrasi di `resources/js/app.tsx`:

```ts
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
}
```

## Cara pakai di HP (setelah live)

| Perangkat            | Langkah                                                                     |
| -------------------- | --------------------------------------------------------------------------- |
| **Android** (Chrome) | Buka link → menu **⋮** → **"Install app"** / **"Tambahkan ke layar utama"** |
| **iPhone** (Safari)  | Buka link → tombol **Bagikan** → **"Tambah ke Layar Utama"**                |

Setelah itu ikon ARSIFY muncul di layar utama dan terbuka seperti aplikasi.

## Catatan

- **Jangan cache HTML/Inertia** di service worker kecuali memang paham
  konsekuensinya — respons login/session bisa jadi usang. Cukup passthrough.
- Uji cepat: `chrome://inspect` (Android jauh) atau DevTools → **Application →
  Manifest** untuk memastikan manifest & service worker terbaca.
- Bila ingin `start_url` langsung ke halaman tertentu, ubah `start_url` (mis.
  `/dashboard`); namun `/` lebih aman karena menangani redirect login.

## Status implementasi: Web Push (tahap 1 — laptop)

Sudah terpasang:

- `public/manifest.webmanifest`, ikon di `public/icons/`, meta iOS di `resources/views/app.blade.php`.
- `public/sw.js`: menerima `push` dan membuka URL notifikasi saat diklik.
- Paket `laravel-notification-channels/webpush`, tabel `push_subscriptions`, trait `HasPushSubscriptions` di `User`.
- Trait `App\Notifications\Concerns\SendsWebPush`: semua notifikasi (disposisi baru, menunggu diteruskan, tenggat, pengingat agenda) ikut dikirim sebagai push bila pengguna sudah mengaktifkannya.
- Endpoint `POST/DELETE /push-subscriptions` dan `POST /push-subscriptions/test`.
- UI: sakelar **Notifikasi perangkat** + **Kirim notifikasi tes** di dropdown bel.

Konfigurasi `.env` (buat kunci sekali dengan `php artisan webpush:vapid`, pakai kunci yang sama di produksi):

```
VAPID_SUBJECT=mailto:admin@domain-anda
VAPID_PUBLIC_KEY=...
VAPID_PRIVATE_KEY=...
```

Notifikasi disposisi dikirim lewat antrean, jadi `php artisan queue:work` (atau `composer dev`) harus berjalan. Notifikasi tes dikirim langsung tanpa antrean.

Tahap berikutnya: iPhone (HTTPS via tunnel + Tambah ke Layar Utama), lalu Android.
