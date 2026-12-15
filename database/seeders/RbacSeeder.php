<?php

namespace Database\Seeders;

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Database\Seeder;

class RbacSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $permissions = [
            // Dashboard
            ['slug' => 'dashboard.view', 'name' => 'Lihat Dashboard', 'module' => 'dashboard'],

            // Incoming Letters
            ['slug' => 'incoming_letters.view', 'name' => 'Lihat Surat Masuk', 'module' => 'incoming_letters'],
            ['slug' => 'incoming_letters.view_confidential', 'name' => 'Lihat Surat Masuk Rahasia', 'module' => 'incoming_letters'],
            ['slug' => 'incoming_letters.create', 'name' => 'Tambah Surat Masuk', 'module' => 'incoming_letters'],
            ['slug' => 'incoming_letters.update', 'name' => 'Ubah Surat Masuk', 'module' => 'incoming_letters'],
            ['slug' => 'incoming_letters.verify', 'name' => 'Verifikasi Draft Surat Masuk', 'module' => 'incoming_letters'],
            ['slug' => 'incoming_letters.delete', 'name' => 'Hapus Surat Masuk', 'module' => 'incoming_letters'],
            ['slug' => 'incoming_letters.force_delete', 'name' => 'Hapus Permanen Surat Masuk', 'module' => 'incoming_letters'],
            ['slug' => 'incoming_letters.import_export', 'name' => 'Import & Export Surat Masuk', 'module' => 'incoming_letters'],

            // Outgoing Letters
            ['slug' => 'outgoing_letters.view', 'name' => 'Lihat Surat Keluar', 'module' => 'outgoing_letters'],
            ['slug' => 'outgoing_letters.create', 'name' => 'Buat Surat Keluar & Ambil Nomor', 'module' => 'outgoing_letters'],
            ['slug' => 'outgoing_letters.update', 'name' => 'Ubah Surat Keluar', 'module' => 'outgoing_letters'],
            ['slug' => 'outgoing_letters.delete', 'name' => 'Hapus Surat Keluar', 'module' => 'outgoing_letters'],
            ['slug' => 'outgoing_letters.force_delete', 'name' => 'Hapus Permanen Surat Keluar', 'module' => 'outgoing_letters'],
            ['slug' => 'outgoing_letters.import_export', 'name' => 'Import & Export Surat Keluar', 'module' => 'outgoing_letters'],

            // Dispositions
            ['slug' => 'dispositions.view', 'name' => 'Lihat Disposisi', 'module' => 'dispositions'],
            ['slug' => 'dispositions.create', 'name' => 'Beri Disposisi (Kepala Biro)', 'module' => 'dispositions'],
            ['slug' => 'dispositions.forward', 'name' => 'Teruskan Disposisi ke Ketua Tim', 'module' => 'dispositions'],
            ['slug' => 'dispositions.update', 'name' => 'Ubah Disposisi', 'module' => 'dispositions'],
            ['slug' => 'dispositions.respond', 'name' => 'Update Tindak Lanjut Disposisi', 'module' => 'dispositions'],
            ['slug' => 'dispositions.generate_docx', 'name' => 'Generate & Unduh Lembar Disposisi', 'module' => 'dispositions'],
            ['slug' => 'dispositions.delete', 'name' => 'Hapus Disposisi', 'module' => 'dispositions'],

            // Master Data
            ['slug' => 'master.view', 'name' => 'Lihat Master Data Arsip', 'module' => 'master'],
            ['slug' => 'master.manage', 'name' => 'Kelola Master Data Arsip', 'module' => 'master'],

            // Events / Jadwal Kegiatan
            ['slug' => 'events.view', 'name' => 'Lihat Jadwal Kegiatan', 'module' => 'events'],
            ['slug' => 'events.create', 'name' => 'Tambah Jadwal Kegiatan', 'module' => 'events'],
            ['slug' => 'events.update', 'name' => 'Ubah Jadwal Kegiatan', 'module' => 'events'],
            ['slug' => 'events.delete', 'name' => 'Hapus Jadwal Kegiatan', 'module' => 'events'],
            ['slug' => 'events.export', 'name' => 'Export Jadwal Kegiatan', 'module' => 'events'],

            // AI Assistant
            ['slug' => 'ai_assistant.use', 'name' => 'Gunakan Tanya AI', 'module' => 'ai_assistant'],
            ['slug' => 'ai_assistant.search_confidential', 'name' => 'AI Cari Dokumen Rahasia', 'module' => 'ai_assistant'],

            // Admin
            ['slug' => 'users.manage', 'name' => 'Kelola Pengguna', 'module' => 'admin'],
            ['slug' => 'roles.manage', 'name' => 'Kelola Role & Permission', 'module' => 'admin'],
            ['slug' => 'activity_logs.view', 'name' => 'Lihat Activity Log', 'module' => 'admin'],
            ['slug' => 'settings.manage', 'name' => 'Kelola Konfigurasi Sistem', 'module' => 'admin'],
        ];

        $permissionIdsBySlug = [];
        foreach ($permissions as $item) {
            $permission = Permission::query()->updateOrCreate(
                ['slug' => $item['slug']],
                ['name' => $item['name'], 'module' => $item['module']],
            );
            $permissionIdsBySlug[$item['slug']] = $permission->id;
        }

        $roles = [
            'super_admin' => [
                'name' => 'Super Admin',
                'description' => 'Akses penuh seluruh modul, manajemen pengguna, konfigurasi sistem, activity log, dan hard delete.',
                'permissions' => array_keys($permissionIdsBySlug),
            ],
            'sekretaris' => [
                'name' => 'Sekretaris',
                'description' => 'Menyiapkan surat masuk/keluar dan meneruskan disposisi dari Kepala Biro ke Ketua Tim.',
                'permissions' => [
                    'dashboard.view',
                    'incoming_letters.view',
                    'incoming_letters.view_confidential',
                    'incoming_letters.create',
                    'incoming_letters.update',
                    'incoming_letters.verify',
                    'incoming_letters.delete',
                    'incoming_letters.import_export',
                    'outgoing_letters.view',
                    'outgoing_letters.create',
                    'outgoing_letters.update',
                    'outgoing_letters.delete',
                    'outgoing_letters.import_export',
                    'dispositions.view',
                    'dispositions.forward',
                    'dispositions.generate_docx',
                    'dispositions.delete',
                    'master.view',
                    'master.manage',
                    'events.view',
                    'events.create',
                    'events.update',
                    'events.delete',
                    'events.export',
                    'ai_assistant.use',
                    'ai_assistant.search_confidential',
                ],
            ],
            'kepala_biro' => [
                'name' => 'Kepala Biro',
                'description' => 'Memberi disposisi: menetapkan instruksi dan tim yang dituju pada surat.',
                'permissions' => [
                    'dashboard.view',
                    'incoming_letters.view',
                    'incoming_letters.view_confidential',
                    'outgoing_letters.view',
                    'dispositions.view',
                    'dispositions.create',
                    'dispositions.update',
                    'dispositions.generate_docx',
                    'master.view',
                    'events.view',
                    'events.export',
                    'ai_assistant.use',
                ],
            ],
            'ketua_tim' => [
                'name' => 'Ketua Tim',
                'description' => 'Menerima disposisi yang diteruskan Sekretaris dan menandainya selesai.',
                'permissions' => [
                    'dashboard.view',
                    'incoming_letters.view',
                    'outgoing_letters.view',
                    'dispositions.view',
                    'dispositions.respond',
                    'events.view',
                    'ai_assistant.use',
                ],
            ],
            // Peran umum: alur khususnya belum ditentukan. Kemungkinan nanti
            // menerima informasi yang diteruskan Ketua Tim; untuk sekarang cukup
            // akses lihat + menindaklanjuti disposisi yang ditugaskan.
            'pegawai' => [
                'name' => 'Pegawai',
                'description' => 'Peran umum (berada di bawah Ketua Tim). Belum ada alur khusus: dapat melihat surat non-rahasia & agenda, Tanya AI terbatas, dan menindaklanjuti disposisi yang ditugaskan.',
                'permissions' => [
                    'dashboard.view',
                    'incoming_letters.view',
                    'outgoing_letters.view',
                    'dispositions.view',
                    'dispositions.respond',
                    'events.view',
                    'ai_assistant.use',
                ],
            ],
        ];

        foreach ($roles as $slug => $config) {
            $role = Role::query()->updateOrCreate(
                ['slug' => $slug],
                ['name' => $config['name'], 'description' => $config['description']],
            );

            $ids = array_values(array_filter(
                array_map(
                    static fn (string $permSlug): ?int => $permissionIdsBySlug[$permSlug] ?? null,
                    $config['permissions'],
                ),
                static fn (?int $id): bool => $id !== null,
            ));

            $role->permissions()->sync($ids);
        }
    }
}
