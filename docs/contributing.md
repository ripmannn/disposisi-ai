# Kontribusi

## Menyiapkan

Ikuti [getting-started.md](getting-started.md). Sebelum mulai, pastikan:

```bash
composer ci:check    # harness lengkap: lint, phpstan, test, frontend
```

## Alur kerja

1. Buat branch dari `main`, mis. `feat/notifikasi-disposisi` atau `fix/login-sso`.
2. Kerjakan perubahan kecil dan fokus.
3. Jalankan pemeriksaan lokal (di bawah).
4. Buka Pull Request dengan deskripsi: masalah, pendekatan, dampak, cara uji.

## Pemeriksaan lokal (Definition of Done)

```bash
composer lint          # rapikan format PHP (Pint)
composer types:check   # PHPStan level 7
npm run check:fix      # lint + format frontend
php artisan test       # test suite
composer ci:check      # semuanya, seperti CI
```

Sebuah perubahan dianggap selesai jika: lint & tipe lulus, test lulus, dan
**dokumentasi diperbarui**.

## Konvensi kode

- **PHP**: gaya Laravel (Pint preset `laravel`). Utamakan atribut `#[Fillable]`
  / `#[Hidden]` / `#[Scope]`, cast enum, dan docblock tipe agar PHPStan level 7
  lolos.
- **Validasi input** ditaruh di Form Request (`app/Http/Requests`), bukan di
  controller.
- **Controller** tipis: `Gate::authorize`, panggil service, pilih respons.
  Logika domain masuk ke `app/Services`.
- **Pekerjaan berat** (HTTP ke AI, embedding, notifikasi, proses panjang) masuk
  ke `app/Jobs` — jangan menahan request web.
- **Transaction** untuk operasi multi-tulis (mis. disposisi + penerima).
- **Frontend**: TypeScript strict; ikuti format `vp` (4 spasi, kutip tunggal,
  `semi`). Halaman baru di `resources/js/pages/<Modul>/<Halaman>.tsx`.
- **Izin**: tambahkan di `RbacSeeder`, pasang di rute/Policy, tampilkan di menu
  bila perlu.

## Database

- Satu migrasi = satu perubahan skema yang jelas. Jangan mengubah migrasi yang
  sudah dirilis; buat migrasi baru.
- Sertakan `down()` yang benar.
- Data awal/referensi masuk seeder (`updateOrCreate`, idempoten).

## Commit & PR

- Pesan commit memakai prefiks: `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`,
  `test:`.
- Setiap PR: minimal satu test untuk perilaku baru, jika memungkinkan.
- Perubahan yang memengaruhi arsitektur/keputusan: catat di
  [architecture.md](architecture.md) atau dokumen terkait.

## Dokumentasi

Dokumentasi adalah bagian dari definisi selesai. Jika kamu mengubah alur,
konfigurasi, atau menambah fitur, perbarui file terkait di `docs/`. Aturan
penulisan ada di [docs/README.md](README.md).
