# Alur: Penomoran

Berkas terkait: `app/Services/NumberingService.php`,
`app/Models/LetterNumberSequence.php`, `config/arsify.php` (`numbering`),
`SystemSettingSeeder`.

## Nomor agenda surat masuk

Format: `{prefix}-{tahun}-{urut}` → contoh `AGD-2026-0001`.

- `prefix` dapat diubah via pengaturan sistem `agenda_prefix` (default `AGD`).
- Diambil dari nomor terakhir pada tahun berjalan (`generateIncomingAgendaNumber`).
- **Catatan:** pembuatan nomor ini belum atomik (hanya membaca nomor terakhir).
  Pada konkurensi tinggi berpotensi tabrakan; lihat [roadmap](../roadmap.md).

## Nomor disposisi

Format: `DSP-{tahun}-{urut}` → contoh `DSP-2026-0001`
(`generateDispositionNumber`). Sama seperti agenda, belum atomik.

## Nomor surat keluar

Format default (dapat diubah via pengaturan `outgoing_number_format`):

```
{level_code}/{sequence}/{manuscript_code}/{classification_code}/{month_roman}/{year}
```

Contoh: `B/001/ND/OT.01.01/XI/2026`.

Placeholder yang tersedia: `{level_code}`, `{sequence}` (3 digit), `{manuscript_code}`,
`{classification_code}`, `{month_roman}`, `{month}` (2 digit), `{year}`.

### Sumber nomor & atomisitas

- Urutan disimpan di `letter_number_sequences`, unik per
  `classification_id` + `year`.
- `allocateOutgoingNumber` berjalan di dalam **transaksi** dan memakai
  `lockForUpdate()`, sehingga dua permintaan bersamaan tidak menghasilkan nomor
  yang sama.
- `previewOutgoingNumber` menampilkan nomor berikutnya **tanpa** menaikkan urutan
  (dipakai endpoint `POST /api/outgoing-letters/preview-number`).

### Catatan

`OutgoingLetterController::store` saat ini mengalokasikan nomor lalu membuat
record di luar satu transaksi; bila pembuatan record gagal, nomor bisa "bolong".
Membungkus keduanya dalam satu transaksi ada di [roadmap](../roadmap.md).
