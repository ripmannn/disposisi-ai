# RBAC / Hak Akses

## Konsep

- **Role** (`roles`) — kelompok pengguna. Tabel pivot ke user: `role_user`.
- **Permission** (`permissions`) — hak spesifik berformat `modul.aksi`.
- Pivot role↔permission: **`role_has_permissions`** (lihat `app/Models/Role.php`).
- `super_admin` selalu lolos semua pemeriksaan (`User::isSuperAdmin()`).

Data awal ada di `database/seeders/RbacSeeder.php`.

## Cara pemeriksaan

Tiga lapis yang saling melengkapi:

1. **Middleware rute** `permission:<slug>` (`app/Http/Middleware/CheckPermission.php`)
   — gerbang kasar untuk modul.
2. **Policy** (`app/Policies/*`) via `Gate::authorize(...)` — aturan per record
   (contoh: pegawai tidak boleh melihat surat _Rahasia / Sangat Rahasia_).
3. **Pemeriksaan manual** di controller/`HandleInertiaRequests` untuk kebutuhan
   khusus (mis. daftar izin untuk menu frontend).

Di frontend, izin dibagikan lewat `auth.permissions` dan dibantu `can(slug)`
di `resources/js/layouts/AppLayout.tsx`.

## Daftar izin

| Modul        | Izin                                                                                                                         |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| Dashboard    | `dashboard.view`                                                                                                             |
| Surat masuk  | `incoming_letters.view`, `.view_confidential`, `.create`, `.update`, `.verify`, `.delete`, `.force_delete`, `.import_export` |
| Surat keluar | `outgoing_letters.view`, `.create`, `.update`, `.delete`, `.force_delete`, `.import_export`                                  |
| Disposisi    | `dispositions.view`, `.create`, `.forward`, `.update`, `.respond`, `.generate_docx`, `.delete`                               |
| Master       | `master.view`, `master.manage`                                                                                               |
| Agenda       | `events.view`, `.create`, `.update`, `.delete`, `.export`                                                                    |
| AI           | `ai_assistant.use`, `ai_assistant.search_confidential`                                                                       |
| Admin        | `users.manage`, `roles.manage`, `activity_logs.view`, `settings.manage`                                                      |

## Matriks peran

| Kemampuan                                      | Super Admin | Sekretaris | Kepala Biro | Ketua Tim |
| ---------------------------------------------- | :---------: | :--------: | :---------: | :-------: |
| Lihat dashboard                                |     ✅      |     ✅     |     ✅      |    ✅     |
| Lihat surat (non-rahasia)                      |     ✅      |     ✅     |     ✅      |    ✅     |
| Lihat **draft** surat masuk                    |     ✅      |     ✅     |     ❌      |    ❌     |
| Lihat surat _Rahasia / Sangat Rahasia_         |     ✅      |     ✅     |     ✅      |    ❌     |
| Tambah/ubah surat masuk & keluar               |     ✅      |     ✅     |     ❌      |    ❌     |
| Verifikasi draft                               |     ✅      |     ✅     |     ❌      |    ❌     |
| Beri disposisi (buat)                          |     ✅      |     ❌     |     ✅      |    ❌     |
| Teruskan disposisi ke Ketua Tim                |     ✅      |     ✅     |     ❌      |    ❌     |
| ACC / tandai selesai disposisi                 |     ✅      |     ❌     |     ❌      |    ✅     |
| Generate DOCX disposisi                        |     ✅      |     ✅     |     ✅      |    ❌     |
| Kelola master data                             |     ✅      |     ✅     |     ❌      |    ❌     |
| Kelola agenda                                  |     ✅      |     ✅     |     ❌      |    ❌     |
| Tanya AI                                       |     ✅      |     ✅     |     ✅      |    ✅     |
| Cari dokumen _Rahasia / Sangat Rahasia_ via AI |     ✅      |     ✅     |     ❌      |    ❌     |
| Kelola pengguna/peran/pengaturan               |     ✅      |     ❌     |     ❌      |    ❌     |

> Ketua Tim hanya melihat disposisi yang ditugaskan kepadanya; Sekretaris dan
> Kepala Biro melihat seluruh disposisi beserta progres per tim.
>
> **Pegawai** (di bawah Ketua Tim) sengaja dibiarkan **umum** karena alurnya
> belum ditentukan. Saat ini hanya: melihat surat non-rahasia & agenda, Tanya AI
> terbatas, dan menindaklanjuti disposisi yang ditugaskan. Kemungkinan nanti
> menerima informasi yang diteruskan Ketua Tim — alur menyusul.
>
> **Menu per peran** diatur lewat `hideRoles` di `AppLayout.tsx` (hanya
> menyembunyikan item; hak akses tidak dicabut):
>
> - **Kepala Biro** — Dashboard · Tindak Lanjut (Disposisi) · **seluruh Master
>   Data** (Data Pegawai + Klasifikasi/Jenis Naskah/Tingkatan/Pengirim). Surat
>   Masuk/Keluar, Tanya AI, dan Agenda disembunyikan.
> - **Sekretaris** — Dashboard · Persuratan (Surat Masuk/Keluar) · Tindak Lanjut
>   · Master Data. Tanya AI & Agenda disembunyikan.
> - **Ketua Tim** — Dashboard · Tindak Lanjut (Disposisi). Surat Masuk/Keluar,
>   Tanya AI, & Agenda disembunyikan; Master Data tidak tampil (tanpa
>   `master.view`).
> - **Pegawai** — Dashboard · Tindak Lanjut (Disposisi). Surat Masuk/Keluar,
>   Tanya AI, & Agenda disembunyikan; Master Data tidak tampil.
> - **Tanya AI** & **Agenda (Jadwal Kegiatan)** kini hanya tampil untuk Super
>   Admin. Keduanya juga dilepas dari dashboard untuk peran lain (tombol "Tanya
>   AI" dan infо agenda). Fitur agenda hanya disembunyikan dari UI — rute,
>   controller, dan model tetap utuh.
>
> **Dashboard per peran** (`DashboardController::index`; `disposition_scope` &
> `visibility`):
>
> - **Statistik surat** — kartu Total Surat Masuk/Keluar, tren 6 bulan, dan
>   panel "Surat Masuk Terbaru" hanya untuk **Sekretaris & Super Admin**
>   (`letter_stats`). Teks ringkasan "surat masuk/keluar hari ini" di banner
>   "Selamat datang" dihapus (sudah ada di kartu).
> - **Ikhtisar tahap disposisi** — kartu Surat Menunggu Disposisi, Menunggu ACC
>   Kepala Biro, dan Menunggu Diteruskan Sekretaris hanya untuk **Kepala Biro,
>   Sekretaris & Super Admin** (`disposition_overview`).
> - **Menunggu ACC Ketua Tim** tampil untuk semua; untuk **Ketua Tim & Pegawai
>   angkanya hanya tugas dia sendiri**, untuk peran lain keseluruhan.
> - Daftar disposisi: **Kepala Biro & Super Admin → semua disposisi**
>   (`scope=all`); **Sekretaris → progres per tim** (`scope=team`); **Ketua Tim
>   & Pegawai → tugas sendiri** (`scope=own`).

## Pratinjau peran (switch role)

Super Admin dapat melihat tampilan tiap peran tanpa akun kedua:

- Blok **profil + dropdown "Lihat sebagai peran"** ada di **baris atas bilah
  samping, sebelum menu utama** (hanya tampil untuk akun yang benar-benar Super
  Admin).
- Setiap perpindahan peran **selalu diarahkan ke `/dashboard`**.
- Pilihan disimpan di session (`impersonated_role_slug`) dan **benar-benar
  mengubah izin** — menu, middleware `permission:`, Policy, dan `Gate::before`
  semuanya mengikuti peran yang dipilih (`User::hasRole`, `hasPermission`,
  `permissionSlugs`).
- Saat aktif, muncul pemberitahuan **di dalam halaman** ("Melihat sebagai
  {peran} — menu dan izin mengikuti peran ini.") beserta tombol **Kembali ke
  Super Admin** (tidak ada banner terpisah di atas header).
- Akun asli tidak berubah; peralihan dicatat di activity log
  (`impersonate` / `impersonate_stop`).
- Peran `super_admin` tidak bisa dipratinjau (itu peran Anda sendiri).

### Path pintasan

Khusus Super Admin, cukup buka URL berikut (langsung ke dashboard):

| Path | Melihat sebagai       |
| ---- | --------------------- |
| `/a` | Super Admin (kembali) |
| `/b` | Kepala Biro           |
| `/t` | Ketua Tim             |
| `/s` | Sekretaris            |
| `/p` | Pegawai               |

Rute: `POST /impersonate/{role}`, `POST /impersonate/stop`, dan
`GET /{roleCode}` (`a/b/t/s/p`) — lihat
`app/Http/Controllers/ImpersonationController.php` &
`App\Services\ImpersonationService`.

## Menambah izin baru

1. Tambahkan entri di `RbacSeeder` (bagian `$permissions`).
2. Berikan ke peran yang sesuai (bagian `$roles`).
3. Pasang di rute (`->middleware('permission:<slug>')`) atau Policy.
4. Jalankan `php artisan db:seed --class=RbacSeeder`.
5. Jika perlu tampil di menu, sesuaikan `navGroups` di `AppLayout.tsx`
   (`groupOrderByRole` mengatur urutan kelompok menu per peran).
