# Database

## Ringkasan

- Driver default: **SQLite**, file `database/database.sqlite` (tidak di-commit).
- Sesi, cache, dan antrean juga memakai tabel di database yang sama.
- Migrations ada di `database/migrations`, seeder di `database/seeders`.

```bash
php artisan migrate --seed     # buat tabel + data awal
php artisan migrate:fresh --seed  # reset total (hati-hati: menghapus data)
```

## Daftar tabel utama

| Kelompok      | Tabel                                                                                        |
| ------------- | -------------------------------------------------------------------------------------------- |
| Autentikasi   | `users`, `password_reset_tokens`, `sessions`                                                 |
| Infrastruktur | `cache`, `cache_locks`, `jobs`, `job_batches`, `failed_jobs`, `notifications`                |
| RBAC          | `roles`, `permissions`, `role_user`, `role_has_permissions`                                  |
| Master data   | `classifications`, `manuscript_types`, `letter_levels`, `senders`, `letter_number_sequences` |
| Persuratan    | `incoming_letters`, `outgoing_letters`, `dispositions`, `disposition_recipients`             |
| Roster        | `forward_roster_entries`, `forward_roster_members`                                           |
| Agenda & AI   | `events`, `event_participants`, `document_embeddings`, `ai_conversations`, `ai_messages`     |
| Sistem        | `activity_logs`, `system_settings`                                                           |

Catatan penting:

- `incoming_letters`, `outgoing_letters`, `dispositions` memakai **soft delete**
  (`deleted_at`).
- `disposition_recipients.team_entry_ids` (JSON) mencatat tim tujuan tiap
  penerima saat disposisi diteruskan; dipakai ringkasan per tim.
- `incoming_letters.agenda_number` dan `dispositions.disposition_number` unik;
  nomor otomatis dihitung ulang bila bentrok (`NumberingService::withUniqueNumber`).
- `system_settings` dibaca lewat `SystemSetting::getValue()` dari **cache**
  (kunci `system_settings.all`); cache dibersihkan otomatis saat pengaturan
  diubah. Bila mengubah tabel ini langsung lewat SQL, jalankan
  `php artisan cache:clear`.
- `letter_number_sequences` menyimpan urutan nomor surat keluar per
  klasifikasi + tahun; diakses dengan `lockForUpdate` agar bebas duplikat.
- `senders` adalah master **pengirim** (singkatan divisi + nama divisi);
  `incoming_letters.sender` menyimpan nama dan `incoming_letters.sender_code`
  menyimpan singkatan yang dicetak di lembar disposisi.
- `document_embeddings.embedding` disimpan sebagai **JSON** (bukan tipe vektor),
  dan kemiripan dihitung di PHP. Lihat [ai-ocr-search](flows/ai-ocr-search.md).

## Urutan seeder

`DatabaseSeeder` memanggil, berurutan:

1. `RbacSeeder` — peran & izin.
2. `MasterDataSeeder` — klasifikasi, jenis naskah, tingkatan.
3. `SenderSeeder` — contoh master pengirim (singkatan + nama divisi).
4. `SystemSettingSeeder` — pengaturan sistem (nama instansi, format nomor, dsb.).
5. `KetuaTeamSeeder` — 21 ketua tim Biro SDM (penerima disposisi).
6. `ForwardRosterSeeder` — 23 baris roster **Diteruskan kepada** (urutan lembar BPS).

Lalu membuat akun demo, contoh surat, disposisi, surat keluar, dan agenda.

## Mengganti ke MySQL/MariaDB

1. Buat database & user (lihat [deployment](deployment.md#database-produksi)).
2. Ubah `.env`:

    ```env
    DB_CONNECTION=mariadb
    DB_HOST=127.0.0.1
    DB_PORT=3306
    DB_DATABASE=arsify
    DB_USERNAME=arsify
    DB_PASSWORD=rahasia
    ```

3. `php artisan config:clear && php artisan migrate --seed`.

Untuk SQLite, biarkan `DB_DATABASE` kosong agar memakai `database/database.sqlite`.
Jika `DB_DATABASE` diisi untuk SQLite, nilainya diartikan sebagai **path file**.

## Backup & restore

```bash
# SQLite
cp database/database.sqlite backups/arsify-$(date +%F).sqlite

# Berkas surat (privat)
tar czf backups/storage-$(date +%F).tar.gz storage/app/private

# MySQL
mysqldump -u arsify -p arsify > backups/arsify-$(date +%F).sql
```

Backup berkala belum otomatis — lihat [roadmap](roadmap.md).

## Setelah menambah/mengubah data arsip

Indeks pencarian semantik dibangun otomatis saat surat/disposisi disimpan
(melalui queue). Untuk membangun ulang seluruh indeks (mis. setelah ganti model
embedding atau impor massal):

```bash
php artisan arsify:index-archive
```
