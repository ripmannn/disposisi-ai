<?php

namespace Database\Seeders;

use App\Models\ForwardRosterEntry;
use App\Models\ForwardRosterMember;
use App\Models\User;
use Illuminate\Database\Seeder;

class ForwardRosterSeeder extends Seeder
{
    /**
     * Seed the "Diteruskan kepada" roster using the official BPS sheet order.
     *
     * Rows without members (e.g. "Disiplin Pegawai") are kept empty on purpose;
     * the disposition sheet prints an underline for the name to be filled by hand.
     */
    public function run(): void
    {
        if (ForwardRosterEntry::query()->exists()) {
            return;
        }

        $rows = [
            ['division' => 'Perencanaan Kebutuhan, Pengadaan ASN, dan Seleksi Pejabat Pimpinan Tinggi', 'members' => [['name' => 'Maya Rachmawati', 'email' => 'maya.rachmawati@arsify.go.id']]],
            ['division' => 'Sistem Informasi Kepegawaian', 'members' => [['name' => 'Evy Rachmayani', 'email' => 'evy.rachmayani@arsify.go.id']]],
            ['division' => 'Mutasi 1', 'members' => [['name' => 'Achmad Mudakir', 'email' => 'achmad.mudakir@arsify.go.id']]],
            ['division' => 'Mutasi 2', 'members' => [['name' => 'Godlif Maruli Tua Nainggolan', 'email' => 'godlif.nainggolan@arsify.go.id']]],
            ['division' => 'Mutasi 3', 'members' => [['name' => 'Joko Satriyo', 'email' => 'joko.satriyo@arsify.go.id']]],
            ['division' => 'Mutasi 4', 'members' => [['name' => 'Artha Satwika', 'email' => 'artha.satwika@arsify.go.id']]],
            ['division' => 'Pembinaan Jabatan Fungsional BPS', 'members' => [['name' => 'Eviphanias H Sinaga', 'email' => 'eviphanias.sinaga@arsify.go.id']]],
            ['division' => 'Pengelolaan Ukom 1', 'members' => [['name' => 'Ratih Widayanti', 'email' => 'ratih.widayanti@arsify.go.id']]],
            ['division' => 'Pengelolaan Ukom 2', 'members' => [['name' => 'Ambar Yuliati', 'email' => 'ambar.yuliati@arsify.go.id']]],
            ['division' => 'Pengelolaan Rekomendasi dan Regulasi 1', 'members' => [['name' => 'Cucu Gantini', 'email' => 'cucu.gantini@arsify.go.id']]],
            ['division' => 'Pengelolaan Rekomendasi dan Regulasi 2', 'members' => [['name' => 'Efrilla Rita Utami', 'email' => 'efrilla.utami@arsify.go.id']]],
            ['division' => 'Asesmen dan Konseling', 'members' => [['name' => 'Yulias Untari', 'email' => 'yulias.untari@arsify.go.id']]],
            ['division' => 'Pengembangan Kompetensi dan Manajemen Risiko', 'members' => [['name' => 'Romy Estradha', 'email' => 'romy.estradha@arsify.go.id']]],
            ['division' => 'Penyusunan HCDP', 'members' => [['name' => 'Meiti Ramadani', 'email' => 'meiti.ramadani@arsify.go.id']]],
            ['division' => 'Penghargaan', 'members' => [['name' => 'Rany Komala Dewi', 'email' => 'rany.dewi@arsify.go.id']]],
            ['division' => 'Kesejahteraan dan Cuti Pegawai', 'members' => [['name' => 'Rita Silvia Br Ginting', 'email' => 'rita.ginting@arsify.go.id']]],
            ['division' => 'Manajemen Talenta', 'members' => [['name' => 'Permata Sakti', 'email' => 'permata.sakti@arsify.go.id']]],
            ['division' => 'Kinerja, SPKP, dan IPLAN', 'members' => [['name' => 'Fahrizal', 'email' => 'fahrizal@arsify.go.id']]],
            ['division' => 'Kegiatan Strategis dan Advokasi Hukum', 'members' => [['name' => 'Fazri Suhendar', 'email' => 'fazri.suhendar@arsify.go.id']]],
            ['division' => 'Disiplin Pegawai', 'members' => []],
            ['division' => 'Klinik', 'members' => [['name' => 'drg. Dina Fitria Agustina', 'email' => 'dina.agustina@arsify.go.id']]],
            ['division' => 'Pengelolaan Arsip dan Layanan Pegawai', 'members' => [['name' => 'Sylvia Magdalena Polak', 'email' => 'sylvia.polak@arsify.go.id']]],
            ['division' => 'CAN', 'members' => [['name' => 'Fahrizal', 'email' => 'fahrizal@arsify.go.id']]],
        ];

        $order = 1;

        foreach ($rows as $row) {
            $entry = ForwardRosterEntry::query()->create([
                'division_name' => $row['division'],
                'sort_order' => $order++,
                'is_active' => true,
            ]);

            $memberOrder = 1;
            foreach ($row['members'] as $member) {
                $user = User::query()->where('email', $member['email'])->first();

                ForwardRosterMember::query()->create([
                    'forward_roster_entry_id' => $entry->id,
                    'user_id' => $user instanceof User ? $user->id : null,
                    'name' => $user instanceof User ? $user->name : $member['name'],
                    'sort_order' => $memberOrder++,
                ]);
            }
        }
    }
}
