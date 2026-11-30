<?php

namespace Database\Seeders;

use App\Models\Classification;
use App\Models\LetterLevel;
use App\Models\ManuscriptType;
use Illuminate\Database\Seeder;

class MasterDataSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $classifications = [
            ['code' => 'OT.01.01', 'name' => 'Organisasi dan Tata Laksana', 'description' => 'Penataan organisasi, tugas, fungsi, dan tata kerja unit Sestama.'],
            ['code' => 'KP.02.01', 'name' => 'Kepegawaian dan SDM', 'description' => 'Administrasi pegawai, mutasi, diklat, dan pembinaan SDM.'],
            ['code' => 'KU.03.01', 'name' => 'Keuangan dan Anggaran', 'description' => 'Pengelolaan DIPA, pertanggungjawaban anggaran, dan pelaporan keuangan.'],
            ['code' => 'HK.04.01', 'name' => 'Hukum dan Perundang-undangan', 'description' => 'Penyusunan regulasi, perjanjian kerja sama, dan telaah hukum.'],
            ['code' => 'HM.05.01', 'name' => 'Hubungan Masyarakat & Protokol', 'description' => 'Publikasi, komunikasi kelembagaan, dan keprotokolan pimpinan.'],
            ['code' => 'PR.06.01', 'name' => 'Perencanaan dan Program', 'description' => 'Rencana strategis, rapat koordinasi, dan evaluasi kinerja.'],
        ];

        foreach ($classifications as $item) {
            Classification::query()->updateOrCreate(
                ['code' => $item['code']],
                ['name' => $item['name'], 'description' => $item['description'], 'is_active' => true],
            );
        }

        $manuscriptTypes = [
            ['code' => 'ND', 'name' => 'Nota Dinas'],
            ['code' => 'SD', 'name' => 'Surat Dinas'],
            ['code' => 'ST', 'name' => 'Surat Tugas'],
            ['code' => 'UND', 'name' => 'Surat Undangan'],
            ['code' => 'SE', 'name' => 'Surat Edaran'],
            ['code' => 'SK', 'name' => 'Surat Keputusan'],
        ];

        foreach ($manuscriptTypes as $item) {
            ManuscriptType::query()->updateOrCreate(
                ['code' => $item['code']],
                ['name' => $item['name'], 'is_active' => true],
            );
        }

        $letterLevels = [
            ['code' => 'B', 'name' => 'Biasa'],
            ['code' => 'P', 'name' => 'Penting'],
            ['code' => 'SP', 'name' => 'Sangat Penting'],
            ['code' => 'R', 'name' => 'Rahasia'],
        ];

        foreach ($letterLevels as $item) {
            LetterLevel::query()->updateOrCreate(
                ['code' => $item['code']],
                ['name' => $item['name'], 'is_active' => true],
            );
        }
    }
}
