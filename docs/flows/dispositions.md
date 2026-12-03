# Alur: Disposisi

Berkas terkait: `app/Http/Controllers/DispositionController.php`,
`app/Http/Controllers/Api/DispositionApiController.php`,
`app/Services/DispositionDocumentService.php`, `app/Models/Disposition.php`.

## Prasyarat

Hanya **surat masuk berstatus final** yang dapat didisposisi. Backend menolak
disposisi atas surat draft (validasi `incoming_letter_id`).

## Membuat disposisi

Di `Dispositions/Create` pengguna mengisi:

- **Surat terkait** — hanya surat final (non-rahasia bila tanpa izin).
- **Instruksi** — teks arahan.
- **Tindakan** (`actions`) — checklist dari 20 opsi resmi BPS
  (`Disposition::STANDARD_ACTIONS`), disimpan sebagai array angka.
- **Diteruskan Kepada** (`forward_entry_ids`) — multiselect (dapat dicari) atas
  baris roster terkelola; lihat [Roster Diteruskan kepada](#daftar-diteruskan-kepada-roster).
- **Info lampiran** & **tenggat** (`due_date`).

Saat disimpan:

1. Nomor disposisi dibuat (`DSP-YYYY-NNNN`).
2. `forward_entry_ids` disimpan pada disposisi (menentukan nomor yang dilingkari di DOCX).
3. Setiap **anggota** pada baris terpilih menjadi `disposition_recipients`
   (status `pending`) dan **dinotifikasi**
   (`DispositionAssignedNotification`).
4. Disposisi diindeks untuk pencarian AI (lewat queue).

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

## Tindak lanjut

Penerima memanggil `PATCH /dispositions/{id}/status` (`dispositions.respond`):

- Status & catatan respons disimpan di `disposition_recipients`.
- Status keseluruhan disposisi diperbarui:
    - Jika pengguna punya `dispositions.update` → status diset langsung.
    - Jika tidak → `completed` bila **semua** penerima selesai, selain itu
      `in_progress`.

`DispositionStatus`: `pending`, `in_progress`, `completed`.

## Melihat & mengubah

- `dispositions.view` untuk melihat; pegawai hanya melihat disposisi yang
  ditugaskan kepadanya.
- `dispositions.update` (Super Admin, Admin, Pimpinan) untuk mengubah isi,
  penerima, dan tindakan. Penerima yang **baru ditambahkan** akan dinotifikasi
  ulang; yang lama tidak.
- Setiap perubahan memicu indeks ulang pencarian.

## Lembar disposisi DOCX

- `POST /api/dispositions/{id}/generate` membuat DOCX resmi dan menyimpannya
  privat (`DispositionDocumentService`).
- `GET /api/dispositions/{id}/download` mengunduh (membuat ulang bila belum ada).
- Membutuhkan izin `dispositions.generate_docx`.
- Edit disposisi menghapus DOCX lama agar dibuat ulang dengan data terbaru.

## Notifikasi & pengingat

- Notifikasi penerima baru: langsung saat create/update.
- Pengingat tenggat: perintah `arsify:notify-disposition-due` (harian).
  Selengkapnya di [notifications.md](notifications.md).

## Otorisasi

`DispositionPolicy` mengatur `view`, `create`, `update`, `respond`, `delete`,
dan `generateDocx`. Pegawai (tanpa `dispositions.create`) dibatasi pada disposisi
yang ditugaskan.
