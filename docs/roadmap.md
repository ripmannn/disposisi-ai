# Roadmap

Dokumen ini merangkum rencana pengembangan dan celah yang diketahui. Legenda
status: ✅ selesai · 🚧 berjalan · ⏳ direncanakan.

## Sudah dikerjakan (fase "Sekarang")

- ✅ Ganti model embedding ke `gemini-embedding-001` (model lama sudah dihentikan).
- ✅ Pindahkan indexing pencarian semantik ke **queue** (`IndexDocumentJob`,
  `IndexArchiveJob`) + perintah `arsify:index-archive`.
- ✅ Notifikasi in-app + email untuk disposisi, dan pengingat terjadwal
  (`arsify:notify-disposition-due`, `arsify:notify-event-reminder`).
- ✅ Kembalikan CI (`.github/workflows/tests.yml`) + `README.md` + folder `docs/`.
- ✅ Zona waktu `Asia/Jakarta` (dibaca dari `APP_TIMEZONE`).
- ✅ Seluruh validasi aksi tulis dipindah ke **Form Request** (`app/Http/Requests`).
- ✅ Roster **Diteruskan kepada** terkelola (tab di Manajemen Pengguna) +
  multiselect yang dapat dicari; nomor baris terpilih dilingkari di DOCX.
- ✅ Master **Pengirim** (singkatan + nama divisi) + combobox di surat masuk yang
  memilih entri master paling mendekati.
- ✅ Mode **OCR lokal** (Tesseract + `LocalFieldExtractor`) yang mengisi field
  otomatis (nomor, tanggal, pengirim, perihal, urgensi) tanpa AI.
- ✅ Lembar disposisi DOCX: nomor lingkaran **terpusat** pada angka (enclose
  character Word, `EQ \o\ac(○,n)`).

## Berikutnya

- ⏳ **Transaksi** pada operasi multi-tulis (impor, surat keluar). Penomoran
  agenda masuk/disposisi sudah aman terhadap bentrok (`withUniqueNumber`) dan
  ACC disposisi sudah memakai transaksi.
- ⏳ **Rate limiting** endpoint API lain (mis. ekstraksi AI). `/api/ai/chat` sudah
  dibatasi per pengguna (`throttle:ai-chat`, lihat [configuration.md](configuration.md#ai--ocr)).
- ⏳ **Paginate** endpoint yang saat ini memuat semua baris (agenda, percakapan AI).
- ⏳ Cache `SystemSetting` agar tidak query berulang.
- ⏳ Pembersihan berkas temp XLSX.

## Nanti

- ⏳ Tindak lanjut disposisi berjenjang (komentar, lampiran hasil, riwayat status).
- ⏳ Template & generator surat keluar (DOCX/PDF) + TTE/BSrE.
- ⏳ Retensi arsip otomatis (JRA) & laporan statistik persuratan.
- ⏳ Cari & filter tersimpan, pencarian lanjutan lintas modul.
- ⏳ Manajemen pegawai lengkap (HR sync) — kini hanya daftar.
- ⏳ Multi-unit/multi-instansi.
- ⏳ Object storage (S3/MinIO) + enkripsi at-rest.
- ⏳ QR/barcode agenda untuk pelacakan surat fisik.
- ⏳ RAG lanjutan (chunking, reranking, ringkasan, deteksi duplikat).
- ⏳ Observability (Sentry/Nightwatch) + health check & alert.
- ⏳ Aktifkan penuh SSO BPS.
- ⏳ Ekspor PDF lembar disposisi (sekarang DOCX).

## Celah runtime yang diketahui

| Celah                                      | Dampak                              | Rencana                            |
| ------------------------------------------ | ----------------------------------- | ---------------------------------- |
| Pencarian memuat semua embedding ke memori | Lambat bila arsip besar             | Index vektor (pgvector/sqlite-vec) |
| SQLite single-writer                       | Lock saat multi-user + worker       | MySQL/MariaDB di produksi          |
| Queue worker manual                        | AI/notifikasi diam bila worker mati | Supervisor + monitoring            |
| Tanpa backup otomatis                      | Risiko kehilangan data              | Jadwal backup + uji restore        |

Kontribusi untuk item di atas dipersilakan — lihat
[contributing.md](contributing.md).
