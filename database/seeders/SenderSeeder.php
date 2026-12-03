<?php

namespace Database\Seeders;

use App\Models\Sender;
use Illuminate\Database\Seeder;

class SenderSeeder extends Seeder
{
    /**
     * Seed a few example senders (singkatan divisi + nama divisi).
     * Edit or extend these from Master Data → Pengirim.
     */
    public function run(): void
    {
        $rows = [
            ['code' => 'DTMS', 'name' => 'Direktur Metodologi Statistik dan Sains Data'],
            ['code' => 'SU', 'name' => 'Sekretariat Utama'],
        ];

        foreach ($rows as $row) {
            Sender::query()->updateOrCreate(
                ['code' => $row['code']],
                ['name' => $row['name'], 'is_active' => true],
            );
        }
    }
}
