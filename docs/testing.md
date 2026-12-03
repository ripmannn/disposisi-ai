# Testing

Test memakai **Pest** di atas PHPUnit, dengan `RefreshDatabase` untuk seluruh
test `Feature` (lihat `tests/Pest.php`).

## Menjalankan

```bash
php artisan test                 # semua test
php artisan test --filter=Ai     # filter nama
composer test                    # lint + phpstan + test
composer ci:check                # sama seperti pipeline CI
```

Saat dijalankan oleh agen AI, output dirapikan oleh `laravel/pao` (JSON ringkas).

## Konfigurasi

`phpunit.xml` menetapkan lingkungan test:

- `DB_CONNECTION=sqlite`, `DB_DATABASE=:memory:` — database sekali pakai.
- `QUEUE_CONNECTION=sync` — job/notifikasi berjalan inline saat test.
- `CACHE_STORE=array`, `SESSION_DRIVER=array`, `MAIL_MAILER=array`.
- `GEMINI_API_KEY=` — **sengaja dikosongkan** agar test tidak memanggil Gemini
  sungguhan, terlepas dari isi `.env` pengembang.

## Cakupan saat ini

| File                             | Fokus                                                  |
| -------------------------------- | ------------------------------------------------------ |
| `AuthAndRbacTest`                | Login, izin, middleware                                |
| `IncomingLetterAndAiTest`        | Surat masuk manual & AI, guard rahasia, impor/ekspor   |
| `FormRequestValidationTest`      | Validasi Form Request pada aksi tulis                  |
| `ResourceUpdateValidationTest`   | Validasi update (kelengkapan aturan)                   |
| `DispositionAndDocxTest`         | Alur disposisi, generate DOCX, roster ketua tim        |
| `ForwardRosterTest`              | Roster **Diteruskan kepada** terkelola (CRUD + urutan) |
| `UrgencyTktTest`                 | Urgensi rahasia & penanda TKT (S/R/B) di DOCX          |
| `SenderMasterTest`               | Master pengirim (CRUD, izin, singkatan di DOCX)        |
| `OcrLocalTest`                   | Endpoint OCR lokal (ekstrak & render)                  |
| `VisionExtractionTest`           | Ekstraksi mode AI/vision                               |
| `OutgoingLetterAndNumberingTest` | Penomoran surat keluar                                 |
| `EventsAndAiAssistantTest`       | Agenda & retrieval AI berbasis izin                    |
| `NotificationAndIndexingTest`    | Notifikasi disposisi/pengingat & indexing semantik     |

Unit (`tests/Unit`):

| File                      | Fokus                                         |
| ------------------------- | --------------------------------------------- |
| `LocalFieldExtractorTest` | Regex ekstraksi metadata OCR lokal (tanpa AI) |

## Pola yang dipakai

```php
// HTTP palsu untuk Gemini
Http::fake(['*' => Http::response([...], 200)]);

// Jangan kirim job sungguhan
Queue::fake();
Queue::assertPushed(ProcessDocumentJob::class);

// Notifikasi
Notification::fake();
Notification::assertSentTo($user, DispositionAssignedNotification::class);

// Berkas
Storage::fake('local');
Storage::disk('local')->assertExists($path);

// Jalankan job langsung
IndexDocumentJob::dispatchSync('incoming_letter', $letter->id);
```

## Menulis test baru

1. Buat file di `tests/Feature` (atau `tests/Unit`).
2. Panggil `$this->seed(RbacSeeder::class)` bila butuh peran/izin.
3. Gunakan factory yang ada (`User::factory()->admin()`, `IncomingLetter::factory()->draft()`, dst.).
4. Isolasi efek samping: `Http::fake()`, `Queue::fake()`, `Notification::fake()`.

Pastikan `composer lint:check`, `composer types:check`, dan `php artisan test`
lulus sebelum push — CI menjalankan ketiganya.
