# Alur: Disposisi

Berkas terkait: `app/Http/Controllers/DispositionController.php`,
`app/Http/Controllers/Api/DispositionApiController.php`,
`app/Services/DispositionDocumentService.php`, `app/Models/Disposition.php`.

## Prasyarat

Hanya **surat masuk berstatus final** yang dapat didisposisi. Backend menolak
disposisi atas surat draft (validasi `incoming_letter_id`).

## Alur berbasis aksi

Disposisi bergerak lewat **aksi** (bukan pilih status bebas); tiap langkah dijaga
`DispositionPolicy` agar alur tidak bisa dilompati:

1. **Kepala Biro** mengisi form Buat Disposisi: memilih surat final, menulis
   instruksi, mencentang tindakan, dan memilih **tim** pada "Diteruskan Kepada"
   (`forward_entry_ids`). Saat disimpan → tahap `awaiting_secretary` (**belum ada
   penerima**); Sekretaris dinotifikasi
   (`DispositionAwaitingForwardNotification`).
2. **Sekretaris** di halaman disposisi memilih salah satu:
    - **Ajukan ke Kepala Biro** → `awaiting_chief`; atau
    - **Teruskan ke Ketua Tim** → `awaiting_team` dan penerima (Ketua Tim dari tim
      terpilih) dibuat + dinotifikasi (`DispositionAssignedNotification`).
3. **Kepala Biro** (tahap `awaiting_chief`) menekan **ACC** → kembali
   `awaiting_secretary`, sehingga Sekretaris dapat meneruskan.
4. **Ketua Tim** (tahap `awaiting_team`): **Terima** → `done`; dan **Batal** (saat
   `done`) → kembali `awaiting_team`.

Surat masuk final yang **belum** punya disposisi = _belum didisposisi_ (KPI
dashboard).

## Kolom isian (Kepala Biro)

- **Surat terkait** — hanya surat final (non-rahasia bila tanpa izin).
- **Instruksi** — teks arahan.
- **Tindakan** (`actions`) — checklist dari 20 opsi resmi BPS
  (`Disposition::STANDARD_ACTIONS`), disimpan sebagai array angka.
- **Diteruskan Kepada** (`forward_entry_ids`) — multiselect (dapat dicari) atas
  baris roster terkelola; lihat [Roster Diteruskan kepada](#daftar-diteruskan-kepada-roster).
- **Info lampiran** & **tenggat** (`due_date`).

Saat disimpan: nomor disposisi dibuat (`DSP-YYYY-NNNN`), `forward_entry_ids`
disimpan (menentukan nomor yang dilingkari di DOCX), dan disposisi diindeks
untuk pencarian AI (lewat queue).

## Tahap disposisi (`stage`)

| Tahap                | Label                          | Arti                                 |
| -------------------- | ------------------------------ | ------------------------------------ |
| `awaiting_chief`     | Menunggu ACC Kepala Biro       | Diajukan Sekretaris ke Kepala Biro   |
| `awaiting_secretary` | Menunggu diteruskan Sekretaris | Kepala Biro sudah disposisi          |
| `awaiting_team`      | Menunggu ACC Ketua Tim         | Sudah diteruskan, tugas jalan di tim |
| `done`               | Sudah di ACC Ketua Tim         | Ketua Tim sudah ACC                  |

`status` (`pending`/`in_progress`/`completed`) tetap dipakai sebagai agregat.
`completed_at` diisi saat tahap `done` (dan dikosongkan bila Ketua Tim membatalkan
ACC). Enum: `App\Enums\DispositionStage`.

## Daftar Diteruskan kepada (roster)

Kolom **Diteruskan kepada** pada lembar disposisi berasal dari daftar terkelola
(tabel `forward_roster_entries` + `forward_roster_members`), bukan daftar ketua
tim yang dikunci di kode.

- **Mengelola:** tab **Diteruskan Kepada** di Manajemen Pengguna
  (`/admin/users`, izin `users.manage`). Setiap baris = satu divisi/bidang +
  nol/lebih nama pegawai (boleh **kosong**, mis. "Disiplin Pegawai").
- **Nomor urut:** otomatis (ditaruh paling bawah) atau diisi **manual**; nomor
  harus **unik** — nomor yang sudah dipakai ditolak dengan pesan validasi. Nomor
  inilah yang tampil dan dilingkari di lembar disposisi.
- **Urutan:** bisa dinaikkan/diturunkan dengan tombol ↑ / ↓.
- **Memilih:** di form Buat/Ubah Disposisi, lewat multiselect yang dapat dicari.
- **Di dokumen (DOCX):** semua baris ditampilkan berurutan; baris terpilih
  **nomornya dilingkari** dan namanya ditebalkan; baris tanpa anggota diberi garis
  isian `- ________________________`. Lingkaran digambar sebagai _enclose character_
  bawaan Word (`EQ \o\ac(○,nomor)` — overstrike **center-aligned**), sehingga
  lingkaran selalu **berpusat pada nomor** di sumbu x dan y, berapa pun lebar
  nomornya. (Pratinjau layar & cetak memakai lingkaran CSS **biru** yang juga
  terpusat pada nomor.)
- Data awal di-seed `ForwardRosterSeeder` mengikuti urutan lembar BPS (23 baris,
  termasuk "Disiplin Pegawai" kosong dan "CAN" terpisah).

## Pratinjau langsung (live preview)

Form **Buat** dan **Ubah** Disposisi menampilkan pratinjau lembar disposisi di
kolom kiri, dengan form di kolom kanan (lebih lebar). Pratinjau ikut berubah
seketika saat kamu: memilih tindakan, memilih baris Diteruskan Kepada (nomornya
langsung dilingkari), mengisi arahan, atau mengganti surat. Ada kontrol zoom
(**− / + / Reset**) seperti pembaca PDF. Komponen:
`resources/js/components/DispositionSheetPreview.tsx`.

## Tindak lanjut (aksi bertahap)

Semua aksi lewat `POST /dispositions/{id}/transition` dengan field `action`:

| Aksi        | Peran       | Dari tahap           | Ke tahap             | Izin                   |
| ----------- | ----------- | -------------------- | -------------------- | ---------------------- |
| `ajukan`    | Sekretaris  | `awaiting_secretary` | `awaiting_chief`     | `dispositions.forward` |
| `acc_chief` | Kepala Biro | `awaiting_chief`     | `awaiting_secretary` | `dispositions.update`  |
| `teruskan`  | Sekretaris  | `awaiting_secretary` | `awaiting_team`      | `dispositions.forward` |
| `terima`    | Ketua Tim   | `awaiting_team`      | `done`\*             | `dispositions.respond` |
| `batal`     | Ketua Tim   | `done`               | `awaiting_team`      | `dispositions.respond` |

\* `done` bila **semua** penerima sudah ACC; jika belum, tetap `awaiting_team`.

Panel **Tindak Lanjut** di halaman disposisi hanya menampilkan tombol yang sah
untuk peran & tahap saat itu (tanpa dropdown status bebas). Aksi `terima`
menyimpan `response_notes` pada `disposition_recipients`.

`DispositionStatus`: `pending`, `in_progress`, `completed`.

## Melihat & mengubah

- `dispositions.view` untuk melihat; Ketua Tim hanya melihat disposisi yang
  ditugaskan kepadanya.
- `dispositions.update` (Super Admin, Kepala Biro) untuk mengubah isi, penerima,
  dan tindakan selama belum diteruskan. Penerima yang **baru ditambahkan** akan
  dinotifikasi ulang; yang lama tidak.
- Setiap perubahan memicu indeks ulang pencarian.

## Lembar disposisi DOCX

- `POST /api/dispositions/{id}/generate` membuat DOCX resmi dan menyimpannya
  privat (`DispositionDocumentService`).
- `GET /api/dispositions/{id}/download` mengunduh (membuat ulang bila belum ada).
- Membutuhkan izin `dispositions.generate_docx`.
- Edit disposisi menghapus DOCX lama agar dibuat ulang dengan data terbaru.

## Notifikasi & pengingat

- Notifikasi Sekretaris saat Kepala Biro membuat disposisi
  (`DispositionAwaitingForwardNotification`); notifikasi Ketua Tim saat
  Sekretaris meneruskan (`DispositionAssignedNotification`).
- Pengingat tenggat: perintah `arsify:notify-disposition-due` (harian).
  Selengkapnya di [notifications.md](notifications.md).

## Otorisasi

`DispositionPolicy` mengatur `view`, `create`, `forward`, `update`, `respond`,
`generateDocx`, `delete`, serta aksi alur `submitToChief`, `approveByChief`,
`accept`, dan `revert`:

- **Kepala Biro** (`dispositions.create`) — memberi disposisi; `approveByChief`.
- **Sekretaris** (`dispositions.forward`) — `submitToChief` / meneruskan ke Ketua Tim.
- **Ketua Tim** (`dispositions.respond`) — `accept` / `revert`.
- Sekretaris & Kepala Biro melihat **semua** disposisi; Ketua Tim hanya yang
  ditugaskan kepadanya (`DispositionPolicy::view` + scoping di
  `DispositionController::index` dan `DashboardController`).
