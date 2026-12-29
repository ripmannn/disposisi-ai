# Alur: Penomoran

Berkas terkait: `app/Services/NumberingService.php`,
`app/Models/LetterNumberSequence.php`, `config/arsify.php` (`numbering`),
`SystemSettingSeeder`.

## Nomor agenda surat masuk

Format: `{prefix}-{tahun}-{urut}` → contoh `AGD-2026-0001`.

- `prefix` dapat diubah via pengaturan sistem `agenda_prefix` (default `AGD`).
- Diambil dari nomor terakhir pada tahun berjalan (`generateIncomingAgendaNumber`).
- Form Tambah Surat Masuk mengisi nomor saran. Bila tidak diubah, form
  mengirimkannya kosong dan server menomori saat menyimpan. Nomor yang diketik
  manual dipakai apa adanya.
- Aman terhadap penyimpanan bersamaan, lihat [Nomor bentrok](#nomor-bentrok).

## Nomor disposisi

Format: `DSP-{tahun}-{urut}` → contoh `DSP-2026-0001`
(`generateDispositionNumber`). Selalu otomatis dan aman terhadap penyimpanan
bersamaan, lihat [Nomor bentrok](#nomor-bentrok).

## Nomor bentrok

Nomor agenda dan nomor disposisi dihitung dari nomor terakhir + 1, jadi dua
penyimpanan bersamaan bisa mendapat nomor yang sama. Kolomnya `unique`, dan
penyimpanan dibungkus `NumberingService::withUniqueNumber()`:

- **Nomor otomatis:** bila indeks unique menolak, nomor dihitung ulang dan
  penyimpanan diulang (maks. 5 kali). Tiap percobaan berjalan dalam transaksi
  (savepoint bila sudah di dalam transaksi).
- **Nomor manual:** tidak diulang; pengguna mendapat pesan validasi pada field
  nomor, bukan error 500.
- Dipakai di `IncomingLetterController::store` / `verify` dan
  `DispositionController::store`.

Cara ini tidak bergantung pada `lockForUpdate`, jadi berlaku juga di SQLite.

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
