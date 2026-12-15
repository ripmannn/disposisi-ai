<?php

namespace Database\Seeders;

use App\Models\Disposition;
use App\Models\DispositionRecipient;
use App\Models\Event;
use App\Models\IncomingLetter;
use App\Models\OutgoingLetter;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call([
            RbacSeeder::class,
            MasterDataSeeder::class,
            SenderSeeder::class,
            SystemSettingSeeder::class,
            KetuaTeamSeeder::class,
            ForwardRosterSeeder::class,
        ]);

        $superAdmin = User::query()->updateOrCreate(
            ['email' => 'superadmin@arsify.go.id'],
            [
                'name' => 'Super Admin Sestama',
                'employee_id' => '198501012010011001',
                'position' => 'Administrator Sistem Utama',
                'unit' => 'Biro Umum & Kesekretariatan',
                'phone' => '08111000001',
                'is_active' => true,
                'password' => Hash::make('password'),
                'email_verified_at' => now(),
            ],
        );
        $superAdmin->roles()->sync([Role::query()->where('slug', 'super_admin')->value('id')]);

        $sekretaris = User::query()->updateOrCreate(
            ['email' => 'sekretaris@arsify.go.id'],
            [
                'name' => 'Rina Kartika (Sekretaris)',
                'employee_id' => '199003152014022002',
                'position' => 'Sekretaris Tata Usaha',
                'unit' => 'Bagian Tata Usaha Sestama',
                'phone' => '08111000002',
                'is_active' => true,
                'password' => Hash::make('password'),
                'email_verified_at' => now(),
            ],
        );
        $sekretaris->roles()->sync([Role::query()->where('slug', 'sekretaris')->value('id')]);

        $kepalaBiro = User::query()->updateOrCreate(
            ['email' => 'kepala-biro@arsify.go.id'],
            [
                'name' => 'Dr. Hendra Wijaya, M.Si.',
                'employee_id' => '197506102000031003',
                'position' => 'Kepala Biro Sumber Daya Manusia',
                'unit' => 'Biro Sumber Daya Manusia',
                'phone' => '08111000003',
                'is_active' => true,
                'password' => Hash::make('password'),
                'email_verified_at' => now(),
            ],
        );
        $kepalaBiro->roles()->sync([Role::query()->where('slug', 'kepala_biro')->value('id')]);

        $pegawai = User::query()->updateOrCreate(
            ['email' => 'pegawai@arsify.go.id'],
            [
                'name' => 'Budi Santoso',
                'employee_id' => '199408202019021004',
                'position' => 'Analis Kebijakan Ahli Pertama',
                'unit' => 'Subbagian Protokol & Persuratan',
                'phone' => '08111000004',
                'is_active' => true,
                'password' => Hash::make('password'),
                'email_verified_at' => now(),
            ],
        );
        $pegawai->roles()->sync([Role::query()->where('slug', 'pegawai')->value('id')]);

        if (User::query()->count() <= 4) {
            User::factory()->count(5)->pegawai()->create();
        }

        if (IncomingLetter::query()->count() === 0) {
            $incoming1 = IncomingLetter::factory()->create([
                'agenda_number' => 'AGD-2026-0001',
                'letter_number' => 'UND-412/BAPPENAS/08/2026',
                'letter_date' => now()->subDays(5)->toDateString(),
                'received_date' => now()->subDays(4)->toDateString(),
                'sender' => 'Kementerian PPN / Bappenas',
                'subject' => 'Undangan Rapat Koordinasi Satu Data Indonesia Tingkat Pusat',
                'urgency' => 'Penting',
                'status' => 'final',
                'extraction_status' => 'success',
                'verified_by' => $sekretaris->id,
                'verified_at' => now()->subDays(4),
                'created_by' => $sekretaris->id,
            ]);

            IncomingLetter::factory()->create([
                'agenda_number' => 'AGD-2026-0002',
                'letter_number' => 'S-198/MENPANRB/11/2026',
                'letter_date' => now()->subDays(2)->toDateString(),
                'received_date' => now()->toDateString(),
                'sender' => 'Kementerian PANRB',
                'subject' => 'Permintaan Evaluasi Kelembagaan dan Reformasi Birokrasi 2026',
                'urgency' => 'Sangat Penting',
                'status' => 'final',
                'extraction_status' => 'skipped',
                'verified_by' => $sekretaris->id,
                'verified_at' => now(),
                'created_by' => $sekretaris->id,
            ]);

            IncomingLetter::factory()->draft()->create([
                'agenda_number' => 'AGD-2026-0003',
                'letter_number' => 'B-88/KEMENKEU/11/2026',
                'letter_date' => now()->subDay()->toDateString(),
                'received_date' => now()->toDateString(),
                'sender' => 'Kementerian Keuangan RI',
                'subject' => 'Draft Hasil Ekstraksi: Sosialisasi Penyusunan RKAKL TA 2027',
                'urgency' => 'Biasa',
                'extraction_status' => 'success',
                'extracted_metadata' => [
                    'letter_number' => ['value' => 'B-88/KEMENKEU/11/2026', 'confidence' => 0.94],
                    'letter_date' => ['value' => now()->subDay()->toDateString(), 'confidence' => 0.91],
                    'sender' => ['value' => 'Kementerian Keuangan RI', 'confidence' => 0.96],
                    'subject' => ['value' => 'Sosialisasi Penyusunan RKAKL TA 2027', 'confidence' => 0.89],
                ],
                'created_by' => $sekretaris->id,
            ]);

            $disposition = Disposition::factory()->create([
                'incoming_letter_id' => $incoming1->id,
                'disposition_number' => 'DSP-2026-0001',
                'instruction' => 'Mohon hadiri rapat koordinasi bersama tim Satu Data dan siapkan bahan paparan Sestama.',
                'status' => 'in_progress',
                'stage' => 'awaiting_team',
                'created_by' => $kepalaBiro->id,
            ]);

            DispositionRecipient::query()->create([
                'disposition_id' => $disposition->id,
                'user_id' => $pegawai->id,
                'status' => 'pending',
            ]);
        }

        if (OutgoingLetter::query()->count() === 0) {
            OutgoingLetter::factory()->create([
                'letter_number' => 'B/001/ND/OT.01.01/XI/2026',
                'letter_date' => now()->toDateString(),
                'recipient' => 'Para Kepala Biro di Lingkungan Sestama',
                'subject' => 'Penyampaian Pedoman Tata Naskah Dinas Elektronik 2026',
                'created_by' => $sekretaris->id,
            ]);
        }

        if (Event::query()->count() === 0) {
            $event1 = Event::factory()->create([
                'title' => 'Rapat Pimpinan Mingguan Sestama',
                'start_at' => now()->setTime(10, 0),
                'end_at' => now()->setTime(12, 0),
                'location' => 'Ruang Rapat Utama Sestama Lt. 3',
                'event_type' => 'Rapat',
                'notes' => 'Membahas progres digitalisasi persuratan dan agenda pekan depan.',
                'created_by' => $sekretaris->id,
            ]);
            $event1->participants()->sync([$kepalaBiro->id, $sekretaris->id, $pegawai->id]);

            $event2 = Event::factory()->create([
                'title' => 'Koordinasi Satu Data Indonesia dengan Bappenas',
                'start_at' => now()->addDays(2)->setTime(14, 0),
                'end_at' => now()->addDays(2)->setTime(16, 0),
                'location' => 'Gedung Bappenas / Hybrid Zoom',
                'event_type' => 'Koordinasi',
                'created_by' => $sekretaris->id,
            ]);
            $event2->participants()->sync([$kepalaBiro->id, $pegawai->id]);
        }
    }
}
