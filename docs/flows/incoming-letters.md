# Alur: Surat Masuk

Berkas terkait: `app/Http/Controllers/IncomingLetterController.php`,
`app/Http/Controllers/Api/IncomingLetterApiController.php`,
`app/Jobs/ProcessDocumentJob.php`, `app/Models/IncomingLetter.php`.

## Tiga mode input

Saat menambah surat (`IncomingLetters/Create`), pengguna memilih mode:

- **Manual** — semua field diisi sendiri. Surat langsung berstatus **final**.
- **OCR (Lokal)** — unggah **satu gambar atau file (PDF)**, lalu **tarik satu atau
  lebih kotak** pada
  pratinjau untuk fokus ke area tertentu (mis. area barcode/tanda tangan untuk
  pengirim, atau bagian atas untuk nomor/tanggal); tanpa kotak = seluruh halaman.
  Untuk PDF, halaman dirender lebih dulu menjadi gambar (`POST /api/ocr/render`)
  agar bisa di-preview. Teks dibaca **Tesseract** (tanpa AI) lalu diekstrak
  **regex** (`LocalFieldExtractor`) untuk semua field; endpoint
  `POST /api/ocr/extract`. Kandidat terbaik untuk tiap field (nomor surat,
  tanggal surat, asal/pengirim, **perihal**, dan **tingkat urgensi**) langsung
  terisi otomatis ke form; klik kandidat lain untuk menggantinya. Urgensi
  dideteksi dari kata _Biasa/Penting/Rahasia_ (juga "Sangat ..."), baik dari baris
  `Sifat` maupun saat label itu hilang dari hasil OCR; perihal tetap terbaca
  walau label `Hal/Perihal` tidak terbaca. Berkas yang diunggah jadi lampiran.
  Cocok untuk hemat token — termasuk dokumen _Rahasia_ (tidak ada yang dikirim
  ke AI).
- **AI** — unggah berkas (PDF/gambar) atau ambil langsung dari **kamera**, lalu isi
  **Tanggal Terima** (manual) + urgensi. Kolom Nomor & Tanggal Surat,
  Asal/Pengirim, dan Perihal diisi otomatis dari hasil ekstraksi; **Lampiran** =
  berkas yang diunggah. Surat dibuat sebagai **draft** dan diproses di latar oleh
  `ProcessDocumentJob`.

## Status & urgensi

| Enum                   | Nilai                                                             |
| ---------------------- | ----------------------------------------------------------------- |
| `IncomingLetterStatus` | `draft`, `final`, `archived`                                      |
| `ExtractionStatus`     | `pending`, `processing`, `success`, `failed`, `skipped`           |
| `LetterUrgency`        | `Biasa`, `Penting`, `Sangat Penting`, `Rahasia`, `Sangat Rahasia` |

Hanya surat berstatus **final** yang dihitung di dashboard dan dapat
didisposisi. Draft tidak dihitung (lihat `DashboardController`).

**Draft adalah pekerjaan Sekretaris.** Hanya peran dengan izin
`incoming_letters.create` (Sekretaris, Super Admin) yang melihat draft — baik di
daftar, membukanya, maupun kartu "Draft Menunggu Verifikasi" di dashboard. Peran
lain (Kepala Biro, Ketua Tim, Pegawai) hanya melihat surat `final`/`archived`
(`IncomingLetterController::index` + `IncomingLetterPolicy::view`).

Daftar juga mendukung filter `?awaiting_disposition=1` — surat **final** yang
belum punya disposisi (dipakai tautan KPI "Surat Menunggu Disposisi" di dashboard
Kepala Biro).

## Siklus hidup mode AI

```
unggah ─▶ draft(pending) ─▶ processing ─┬─▶ success  ─▶ [verifikasi manual] ─▶ final
                                         └─▶ failed   ─▶ isi manual
```

1. Berkas divalidasi: tipe (`pdf/jpg/jpeg/png`), ukuran, dan jumlah halaman PDF.
   Dokumen _Rahasia / Sangat Rahasia_ **ditolak** untuk mode AI.
2. `ProcessDocumentJob` melakukan OCR + ekstraksi metadata
   (lihat [ai-ocr-search.md](flows/ai-ocr-search.md)).
3. Hasil ekstraksi disimpan di `extracted_metadata` beserta tingkat keyakinan.
   Surat **tetap draft** — AI tidak pernah membuat record resmi final.
4. Pengguna memverifikasi lewat `POST /incoming-letters/{id}/verify`, yang
   mengeset status `final`, `verified_by`, dan `verified_at`, lalu memicu
   indeks pencarian.

## Berkas lampiran

- Disimpan di disk **privat** `local` (`storage/app/private`), path di `file_path`.
- Tidak dipublikasikan langsung. Pratinjau melalui
  `GET /incoming-letters/{id}/preview` yang memanggil `Gate::authorize('view', ...)`
  dan **dicatat ke activity log**.
- Saat mengganti lampiran, berkas lama dihapus.

## Otorisasi

`IncomingLetterPolicy`:

- `view`/`update` menolak dokumen _Rahasia / Sangat Rahasia_ bila pengguna tidak punya
  `incoming_letters.view_confidential`.
- Daftar (`index`) otomatis memfilter dokumen rahasia untuk pengguna tanpa izin.

## Impor & ekspor

- `GET /api/incoming-letters/export` → XLSX (butuh `incoming_letters.import_export`).
- `POST /api/incoming-letters/import` → XLSX/CSV; setiap baris jadi surat **final**
  dan diindeks. Baris yang tidak valid dicatat di `errors`. Baris yang valid
  disimpan dalam **satu transaksi**: bila satu baris gagal disimpan, seluruh
  impor dibatalkan (tidak ada data setengah jadi).

## Hapus

Soft delete (`deleted_at`). Saat dihapus, job indexing dijalankan dan menghapus
embedding dokumen tersebut dari indeks pencarian.

## Pengirim (asal surat)

Field **Asal / Pengirim Surat** memakai **combobox** dari master **Pengirim**
(`Master Data → Pengirim`, tabel `senders`; juga tersedia sebagai tab
**Divisi & Singkatan** di **Manajemen Pengguna**). Tiap entri punya **singkatan
divisi** (mis. `DTMS`) dan **nama divisi**; mengetik mencari berdasarkan
keduanya, dan entri bebas tetap boleh diketik manual.

Nilai yang diketik (atau hasil OCR) **dibandingkan otomatis dengan master** dan
**entri paling mendekati dipilih** — cocok lewat nama maupun singkatan, tahan
salah ketik/OCR, tanda baca, teks terpotong, atau hanya sebagian nama divisi
(mis. "Sekretariat" → `SU`). Bila tidak ada yang cukup dekat, teks dibiarkan apa
adanya tanpa singkatan. Pencocokan ada di `resources/js/lib/senderMatch.ts` dan
dipakai saat blur di field maupun saat OCR mengisi pengirim.

Saat disimpan, surat menyimpan `sender` (nama) dan `sender_code` (singkatan).
Pada **lembar disposisi (DOCX)**, kolom _Dari_ mencetak **singkatan** bila ada,
selain itu nama pengirim.
