# Dokumentasi ARSIFY AI

Folder ini adalah sumber kebenaran (source of truth) untuk cara kerja, konvensi,
dan operasional sistem. Tujuannya: **orang baru bisa memahami & mengambil alih
kode dengan cepat**.

## Peta dokumentasi

| Dokumen                                        | Isi                                                         |
| ---------------------------------------------- | ----------------------------------------------------------- |
| [architecture.md](architecture.md)             | Arsitektur, lapisan kode, struktur folder, keputusan desain |
| [getting-started.md](getting-started.md)       | Menyiapkan lingkungan lokal & menjalankan aplikasi          |
| [configuration.md](configuration.md)           | Referensi variabel `.env` dan artinya                       |
| [database.md](database.md)                     | Skema, migrasi, seeder, backup                              |
| [rbac.md](rbac.md)                             | Peran, izin, dan matriks akses                              |
| [notifications.md](notifications.md)           | Notifikasi in-app, email, dan pengingat terjadwal           |
| [testing.md](testing.md)                       | Strategi pengujian & menjalankan test                       |
| [deployment.md](deployment.md)                 | Menyiapkan produksi                                         |
| [pwa.md](pwa.md)                               | PWA & shortcut ikon aplikasi di layar utama HP              |
| [contributing.md](contributing.md)             | Konvensi kode & alur kontribusi                             |
| [roadmap.md](roadmap.md)                       | Rencana pengembangan                                        |
| Alur: [surat-masuk](flows/incoming-letters.md) | Siklus hidup surat masuk (manual & AI)                      |
| Alur: [disposisi](flows/dispositions.md)       | Membuat, meneruskan, dan menindaklanjuti disposisi          |
| Alur: [ai-ocr-search](flows/ai-ocr-search.md)  | OCR, ekstraksi metadata, dan pencarian semantik             |
| Alur: [numbering](flows/numbering.md)          | Aturan penomoran agenda & surat keluar                      |

## Konvensi dokumentasi

Supaya dokumen tetap berguna:

1. **Perbarui dokumen di perubahan yang sama.** Jika kamu mengubah perilaku,
   perbarui dokumen terkait dalam Pull Request yang sama.
2. **Tautkan ke kode.** Sebut path file konkret (mis. `app/Services/OcrService.php`)
   agar pembaca bisa langsung menelusuri.
3. **Jelaskan "kenapa", bukan hanya "apa".** Keputusan desain dicatat di
   [architecture.md](architecture.md#keputusan-desain) atau sebagai catatan singkat.
4. **Satu topik satu file.** Dokumen panjang perlu dipecah agar mudah ditemukan.
5. **Bahasa: Bahasa Indonesia**, istilah teknis boleh dalam bahasa Inggris.
