# Alur: AI, OCR & Pencarian Semantik

Berkas terkait: `app/Services/OcrService.php`,
`app/Services/PdfInspectorService.php`, `app/Services/GeminiService.php`,
`app/Services/LocalFieldExtractor.php`, `app/Services/SemanticSearchService.php`,
`app/Jobs/ProcessDocumentJob.php`, `app/Jobs/IndexDocumentJob.php`,
`app/Console/Commands/IndexArchiveCommand.php`.

## 1. OCR dan ekstraksi metadata

Ada dua jalur ekstraksi: **OCR lokal** (mode _OCR Lokal_, tanpa AI — Tesseract +
regex `LocalFieldExtractor`, endpoint `POST /api/ocr/extract`; lihat
[surat-masuk](incoming-letters.md)) dan **mode AI** di bawah ini.

Dipicu dari mode AI saat menambah surat masuk. `ProcessDocumentJob`:

1. **Guard rahasia** — dokumen _Rahasia / Sangat Rahasia_ diblokir dan tidak pernah dikirim ke AI
   (di-set `skipped`).
2. **Batas halaman** — PDF yang melebihi `ARSIFY_MAX_PDF_PAGES` ditolak.
3. **Ekstraksi teks** (`OcrService`):
    - PDF digital → `PdfInspectorService::extractText` (via `pdftotext`, fallback
      parser PHP).
    - PDF scan / gambar → `pdftoppm` mengubah halaman menjadi PNG lalu Tesseract
      (`tesseract ... -l ind+eng`).
4. **Metadata** (`GeminiService::extractMetadata`) — mengirim **teks** (bukan
   berkas) ke Gemini, meminta JSON: `letter_number`, `letter_date`, `sender`,
   `subject`, masing-masing dengan `confidence`. Untuk `sender`, prompt
   mengarahkan agar mengambil **baris jabatan/unit pada blok tanda tangan**
   (kanan bawah, sering berdekatan dengan barcode/QR/cap), bukan nama pejabat
   yang menandatangani.

    Secara default (`ARSIFY_AI_USE_VISION=false`) hanya **teks OCR** yang dikirim
    ke Gemini. Set `true` untuk memakai **vision**: berkas PDF/gambar dikirim
    langsung ke Gemini (`inline_data`) sehingga tata letak — termasuk teks di
    samping barcode — terbaca walau OCR lokal melewatkannya; bila vision
    gagal/tidak tersedia, otomatis jatuh ke jalur OCR teks. Dokumen
    **Rahasia/Sangat Rahasia** tetap tidak pernah dikirim ke AI.

5. Bila rata-rata keyakinan < `min_confidence` (default 0.45) → status `failed`.
6. Hasil disimpan sebagai metadata pada surat **draft** untuk diverifikasi manusia.

Status ekstraksi: `pending` → `processing` → `success` / `failed` / `skipped`.

## 2. Indeks pencarian semantik

Setiap kali surat/disposisi disimpan, controller **tidak** memanggil Gemini
langsung, melainkan men-_dispatch_ `IndexDocumentJob`:

- `SemanticSearchService::indexDocument($type, $id)` membangun teks dokumen,
  menghasilkan embedding (`GeminiService::embedText`), dan menyimpannya di
  `document_embeddings`.
- Surat yang bukan `final` **tidak** diindeks; jika sebelumnya terindeks, barisnya
  dihapus (`forget`).
- Dokumen yang dihapus (soft delete) ikut dibersihkan.

Membangun ulang seluruh indeks:

```bash
php artisan arsify:index-archive        # sinkron, untuk operator
# atau dispatch IndexArchiveJob (queue) untuk arsip besar
```

Model embedding: **`gemini-embedding-001`** (`GEMINI_EMBEDDING_MODEL`).

## 3. Pencarian (Tanya AI)

`SemanticSearchService::search($query, $user, $limit)` menggabungkan:

- **Skor semantik** — cosine similarity antara embedding query dan dokumen
  (bobot 0.65).
- **Skor kata kunci** — proporsi token yang cocok (bobot 0.35).

Penyaringan sadar-izin:

- Dokumen _Rahasia / Sangat Rahasia_ disembunyikan kecuali pengguna punya
  `ai_assistant.search_confidential`.
- Pegawai hanya melihat disposisi yang ditugaskan kepadanya.

Hasil dikirim bersama pertanyaan ke `GeminiService::chatWithContext`, yang
menjawab **hanya** berdasarkan konteks arsip (RAG). Bila `GEMINI_API_KEY` kosong
atau gagal, jawaban jatuh ke ringkasan konteks offline.

## Catatan & keterbatasan

- Embedding disimpan sebagai **JSON**; kemiripan dihitung di PHP. Ini sederhana
  tetapi O(N) — untuk arsip besar perlu **index vektor** (pgvector/sqlite-vec).
- Pada free tier Gemini, isi yang dikirim dapat dipakai Google untuk perbaikan
  produk — jaga `ARSIFY_BLOCK_CONFIDENTIAL=true` dan pertimbangkan billing.
- `ARSIFY_AUTO_INDEX_ON_SEARCH=false` secara default. Jangan aktifkan di produksi
  (dapat menahan request pertama).
