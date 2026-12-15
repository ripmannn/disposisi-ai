<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class KetuaTeamSeeder extends Seeder
{
    /**
     * Seed the 21 named Ketua Tim (role: ketua_tim) from Biro Sumber Daya Manusia.
     */
    public function run(): void
    {
        $ketuaTimRole = Role::query()->where('slug', 'ketua_tim')->first();
        $defaultPassword = Hash::make('password');

        $ketuaTeams = [
            [
                'name' => 'Maya Rachmawati',
                'email' => 'maya.rachmawati@arsify.go.id',
                'employee_id' => '198001012005012001',
                'position' => 'Perencanaan Kebutuhan, Pengadaan ASN, dan Seleksi Pejabat Pimpinan Tinggi',
                'phone' => '08112000001',
            ],
            [
                'name' => 'Evy Rachmayani',
                'email' => 'evy.rachmayani@arsify.go.id',
                'employee_id' => '198002022005012002',
                'position' => 'Sistem Informasi Kepegawaian',
                'phone' => '08112000002',
            ],
            [
                'name' => 'Achmad Mudakir',
                'email' => 'achmad.mudakir@arsify.go.id',
                'employee_id' => '198003032005011003',
                'position' => 'Mutasi 1',
                'phone' => '08112000003',
            ],
            [
                'name' => 'Godlif Maruli Tua Nainggolan',
                'email' => 'godlif.nainggolan@arsify.go.id',
                'employee_id' => '198004042005011004',
                'position' => 'Mutasi 2',
                'phone' => '08112000004',
            ],
            [
                'name' => 'Joko Satriyo',
                'email' => 'joko.satriyo@arsify.go.id',
                'employee_id' => '198005052005011005',
                'position' => 'Mutasi 3',
                'phone' => '08112000005',
            ],
            [
                'name' => 'Artha Satwika',
                'email' => 'artha.satwika@arsify.go.id',
                'employee_id' => '198006062005011006',
                'position' => 'Mutasi 4',
                'phone' => '08112000006',
            ],
            [
                'name' => 'Eviphanias H Sinaga',
                'email' => 'eviphanias.sinaga@arsify.go.id',
                'employee_id' => '198007072005012007',
                'position' => 'Pembinaan Jabatan Fungsional BPS',
                'phone' => '08112000007',
            ],
            [
                'name' => 'Ratih Widayanti',
                'email' => 'ratih.widayanti@arsify.go.id',
                'employee_id' => '198008082005012008',
                'position' => 'Pengelolaan Ukom 1',
                'phone' => '08112000008',
            ],
            [
                'name' => 'Ambar Yuliati',
                'email' => 'ambar.yuliati@arsify.go.id',
                'employee_id' => '198009092005012009',
                'position' => 'Pengelolaan Ukom 2',
                'phone' => '08112000009',
            ],
            [
                'name' => 'Cucu Gantini',
                'email' => 'cucu.gantini@arsify.go.id',
                'employee_id' => '198010102005012010',
                'position' => 'Pengelolaan Rekomendasi dan Regulasi 1',
                'phone' => '08112000010',
            ],
            [
                'name' => 'Efrilla Rita Utami',
                'email' => 'efrilla.utami@arsify.go.id',
                'employee_id' => '198011112005012011',
                'position' => 'Pengelolaan Rekomendasi dan Regulasi 2',
                'phone' => '08112000011',
            ],
            [
                'name' => 'Yulias Untari',
                'email' => 'yulias.untari@arsify.go.id',
                'employee_id' => '198012122005012012',
                'position' => 'Asesmen dan Konseling',
                'phone' => '08112000012',
            ],
            [
                'name' => 'Romy Estradha',
                'email' => 'romy.estradha@arsify.go.id',
                'employee_id' => '198101132006011013',
                'position' => 'Pengembangan Kompetensi dan Manajemen Risiko',
                'phone' => '08112000013',
            ],
            [
                'name' => 'Meiti Ramadani',
                'email' => 'meiti.ramadani@arsify.go.id',
                'employee_id' => '198102142006012014',
                'position' => 'Penyusunan HCDP',
                'phone' => '08112000014',
            ],
            [
                'name' => 'Rany Komala Dewi',
                'email' => 'rany.dewi@arsify.go.id',
                'employee_id' => '198103152006012015',
                'position' => 'Penghargaan',
                'phone' => '08112000015',
            ],
            [
                'name' => 'Rita Silvia Br Ginting',
                'email' => 'rita.ginting@arsify.go.id',
                'employee_id' => '198104162006012016',
                'position' => 'Kesejahteraan dan Cuti Pegawai',
                'phone' => '08112000016',
            ],
            [
                'name' => 'Permata Sakti',
                'email' => 'permata.sakti@arsify.go.id',
                'employee_id' => '198105172006012017',
                'position' => 'Manajemen Talenta',
                'phone' => '08112000017',
            ],
            [
                'name' => 'Fahrizal',
                'email' => 'fahrizal@arsify.go.id',
                'employee_id' => '198106182006011018',
                'position' => 'Kinerja, SPKP, IPLAN, dan CAN',
                'phone' => '08112000018',
            ],
            [
                'name' => 'Fazri Suhendar',
                'email' => 'fazri.suhendar@arsify.go.id',
                'employee_id' => '198107192006011019',
                'position' => 'Kegiatan Strategis dan Advokasi Hukum',
                'phone' => '08112000019',
            ],
            [
                'name' => 'drg. Dina Fitria Agustina',
                'email' => 'dina.agustina@arsify.go.id',
                'employee_id' => '198108202006012020',
                'position' => 'Klinik',
                'phone' => '08112000020',
            ],
            [
                'name' => 'Sylvia Magdalena Polak',
                'email' => 'sylvia.polak@arsify.go.id',
                'employee_id' => '198109212006012021',
                'position' => 'Pengelolaan Arsip dan Layanan Pegawai',
                'phone' => '08112000021',
            ],
        ];

        foreach ($ketuaTeams as $member) {
            $user = User::query()->updateOrCreate(
                ['email' => $member['email']],
                [
                    'name' => $member['name'],
                    'employee_id' => $member['employee_id'],
                    'position' => $member['position'],
                    'unit' => 'Biro Sumber Daya Manusia',
                    'phone' => $member['phone'],
                    'is_active' => true,
                    'password' => $defaultPassword,
                    'email_verified_at' => now(),
                ],
            );

            if ($ketuaTimRole !== null) {
                $user->roles()->sync([$ketuaTimRole->id]);
            }
        }
    }
}
