# Arsitektur

## Ringkasan

ARSIFY AI adalah **satu aplikasi Laravel** (monolith) yang menyajikan UI React
melalui **Inertia.js**. Tidak ada REST API terpisah untuk UI; controller
mengembalikan `Inertia::render(...)` dan komponen React di `resources/js/pages`
menerima data sebagai props.

```
Browser ──▶ Laravel (routes → middleware → controller → service/model)
                     │
                     ├── Inertia::render(page, props)  ──▶ React page
                     │
                     └── Queue job (OCR/AI/indexing/notifikasi)
```

## Struktur folder

```
app/
  Console/Commands/     Perintah artisan custom (arsify:*)
  Enums/                Enum domain (status, urgensi, dsb.)
  Http/
    Controllers/        Controller web (Inertia) & Api (JSON)
    Middleware/         CheckPermission, EnsureUserIsActive, HandleInertiaRequests
    Requests/           Form Request (validasi + otorisasi input)
  Jobs/                 Pekerjaan latar (queue)
  Models/               Model Eloquent
  Notifications/        Notifikasi database + mail
  Policies/             Otorisasi per model
  Providers/            Service provider
  Services/             Logika domain yang dapat dipakai ulang
config/                 Konfigurasi (arsify.php = konfigurasi domain)
database/
  factories/            Factory test/seeder
  migrations/           Skema
  seeders/              Data awal (RBAC, master, demo)
docs/                   Dokumentasi ini
resources/
  css/                  Tailwind
  js/
    components/         Komponen React bersama
    layouts/            AppLayout (shell aplikasi)
    lib/                Utilitas bersama (mis. senderMatch)
    pages/              Halaman Inertia, satu folder per modul (lihat konvensi)
    types/              Tipe TypeScript bersama
  views/app.blade.php   Template Inertia
routes/
  web.php               Rute web (auth + active)
  api.php               Rute JSON (session-based)
  console.php           Perintah & penjadwalan
tests/                  Test Pest
```

### Konvensi penamaan halaman

Folder `resources/js/pages` mengikuti gaya Next.js (Pages Router): **satu folder
per modul**, nama file **lowercase-kebab**, dan halaman daftar bernama
`index.tsx`. String `Inertia::render('Modul/halaman')` di controller memetakan
langsung ke `resources/js/pages/Modul/halaman.tsx`.

| Halaman        | Nama file    |
| -------------- | ------------ |
| Daftar/landing | `index.tsx`  |
| Form tambah    | `create.tsx` |
| Form ubah      | `edit.tsx`   |
| Detail         | `show.tsx`   |
| Satu layar     | `<nama>.tsx` |

Contoh: `Inertia::render('IncomingLetters/index')` →
`resources/js/pages/IncomingLetters/index.tsx`.

## Lapisan dan tanggung jawab

- **Form Request** (`app/Http/Requests`) — aturan validasi untuk setiap aksi
  tulis, dipisahkan dari controller agar rapi dan dapat dipakai ulang.
- **Controller** — otorisasi (`Gate::authorize`), memanggil service, memilih
  respons (redirect/Inertia/JSON). Validasi ditangani Form Request; controller
  tidak menaruh logika berat.
- **Service** (`app/Services`) — logika domain: penomoran, OCR, Gemini, indeks
  pencarian, ekspor spreadsheet, pembuatan DOCX, audit log.
- **Model** — relasi, cast, scope, akses atribut. Tidak memanggil HTTP.
- **Job** (`app/Jobs`) — pekerjaan berat/lambat yang tidak boleh menahan request:
  `ProcessDocumentJob` (OCR+AI), `IndexDocumentJob`/`IndexArchiveJob`
  (embedding), notifikasi.
- **Policy** — aturan "siapa boleh apa" per record.

## Alur request (web)

1. Middleware `web` (cookie, session, CSRF) + `HandleInertiaRequests` (shared props)
    - `EnsureUserIsActive`.
2. Rute dilindungi `auth` + `active`; beberapa memakai `permission:<slug>`.
3. Controller memanggil `Gate::authorize(...)` untuk otorisasi per record.
4. Data dikirim ke komponen React via `Inertia::render`.
5. Untuk respons JSON (API), middleware API menambahkan session + CSRF.

## Keputusan desain

- **Monolith + Inertia, bukan SPA + REST terpisah.** Lebih sedikit lapisan,
  otorisasi & validasi hanya di satu tempat, dan data awal halaman langsung
  tersedia.
- **File surat disimpan privat** (`storage/app/private`) dan disajikan lewat
  controller ber-otorisasi, bukan symlink publik. Ini melindungi berkas rahasia.
- **Pekerjaan lambat masuk queue** (AI, embedding, notifikasi) agar request web
  tetap cepat. Butuh queue worker (lihat [deployment](deployment.md)).
- **Audit log menyeluruh** (`ActivityLogger`) untuk jejak aktivitas.
- **Guard dokumen _Rahasia / Sangat Rahasia_** diterapkan berlapis: di controller, di API, dan di
  dalam job — dokumen rahasia tidak pernah dikirim ke AI.
- **Konfigurasi domain di `config/arsify.php`** (bukan `config/services.php`)
  agar label jelas dan mudah diuji.
- **Pesan sekali-pakai (toast) memakai flash Inertia v3, bukan shared props.**
  `HandleInertiaRequests::bridgeSessionFlash()` memindahkan flash session Laravel
  (`success` / `error` / `open_notifications`) ke `Inertia::flash()`, dan client
  mendengarkan event `flash` di `resources/js/app.tsx` untuk menampilkannya.
  Flash Inertia dikirim sekali per respons dan **tidak** ikut disimpan di history
  state browser, sehingga toast tidak muncul lagi saat user menekan tombol Back.
- **Tombol Back setelah login/logout memakai history encryption Inertia.**
  `config/inertia.php` (`history.encrypt`, env `INERTIA_ENCRYPT_HISTORY`, default
  `true`) mengenkripsi riwayat halaman di browser, dan `Inertia::clearHistory()`
  di `AuthenticatedSessionController` menghapus kuncinya saat login/logout.
  Halaman dari sesi sebelumnya tidak bisa didekripsi, jadi Inertia memuat ulang
  dari server dan middleware `auth`/`guest` mengarahkan ke halaman yang sesuai
  (login → Back tetap di aplikasi; logout → Back ke `/login`). Enkripsi butuh
  **HTTPS** (atau `localhost`); tanpa itu browser menyimpan riwayat tanpa enkripsi
  dan Back bisa menampilkan halaman lama dari cache.
- **Rute frontend ter-tipe** via Wayfinder (`resources/js/routes`, `actions`)
  yang di-generate saat build; folder ini tidak di-commit.

## Di mana menambahkan kode?

| Kebutuhan          | Lokasi                                                            |
| ------------------ | ----------------------------------------------------------------- |
| Halaman baru       | `resources/js/pages/<Modul>/<halaman>.tsx` + rute + controller    |
| Aksi JSON          | `app/Http/Controllers/Api/...` + `routes/api.php`                 |
| Validasi form baru | `app/Http/Requests/...` lalu pakai di controller                  |
| Logika domain baru | `app/Services/...`                                                |
| Pekerjaan latar    | `app/Jobs/...` + daftarkan di service/command                     |
| Perintah terjadwal | `app/Console/Commands` + `routes/console.php`                     |
| Izin baru          | `database/seeders/RbacSeeder.php` + `routes/web.php` (middleware) |
| Tabel baru         | `database/migrations/...` + model + factory                       |

## Komponen frontend bersama

Beberapa komponen di `resources/js/components` dipakai lintas modul:

- **`DateField`** — input tanggal format `dd/mm/yy` dengan **date picker**
  (popover kalender) sekaligus bisa diketik manual; nilai yang disimpan ke form
  tetap ISO `YYYY-MM-DD`. Dipakai di form surat masuk, surat keluar, dan disposisi.
- **`SenderCombobox`** + `lib/senderMatch.ts` — pemilih pengirim (master) dengan
  **pencocokan terdekat**.
- **`SearchMultiSelect`** — multiselect dengan pencarian (mis. Diteruskan Kepada).
- **`DispositionSheetPreview`** — lembar disposisi untuk pratinjau layar & cetak.
