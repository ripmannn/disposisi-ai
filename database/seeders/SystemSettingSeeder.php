<?php

namespace Database\Seeders;

use App\Models\SystemSetting;
use Illuminate\Database\Seeder;

class SystemSettingSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $settings = [
            [
                'key' => 'institution_name',
                'value' => 'BADAN PUSAT STATISTIK',
                'group' => 'general',
                'type' => 'string',
                'label' => 'Nama Instansi',
            ],
            [
                'key' => 'unit_name',
                'value' => 'SEKRETARIAT UTAMA',
                'group' => 'general',
                'type' => 'string',
                'label' => 'Unit Kerja',
            ],
            [
                'key' => 'institution_address',
                'value' => 'Jl. Dr. Sutomo 6-8 Jakarta 10710',
                'group' => 'general',
                'type' => 'string',
                'label' => 'Alamat Instansi',
            ],
            [
                'key' => 'outgoing_number_format',
                'value' => '{level_code}/{sequence}/{manuscript_code}/{classification_code}/{month_roman}/{year}',
                'group' => 'numbering',
                'type' => 'string',
                'label' => 'Format Nomor Surat Keluar',
            ],
            [
                'key' => 'agenda_prefix',
                'value' => 'AGD',
                'group' => 'numbering',
                'type' => 'string',
                'label' => 'Prefix Nomor Agenda Surat Masuk',
            ],
            [
                'key' => 'ai_block_confidential',
                'value' => '1',
                'group' => 'ai',
                'type' => 'boolean',
                'label' => 'Blokir Dokumen Rahasia dari Gemini AI',
            ],
            [
                'key' => 'ai_max_pdf_pages',
                'value' => '10',
                'group' => 'ai',
                'type' => 'integer',
                'label' => 'Batas Maksimal Halaman PDF AI',
            ],
            [
                'key' => 'disposition_header_title',
                'value' => 'LEMBAR DISPOSISI SEKRETARIAT UTAMA',
                'group' => 'disposition',
                'type' => 'string',
                'label' => 'Judul Header Lembar Disposisi',
            ],
        ];

        foreach ($settings as $setting) {
            SystemSetting::query()->updateOrCreate(
                ['key' => $setting['key']],
                $setting,
            );
        }
    }
}
