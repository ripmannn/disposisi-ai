<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Tim (forward_roster_entries) tempat penerima ini dituju saat disposisi
     * diteruskan. JSON array karena satu pegawai bisa anggota beberapa tim.
     * Disimpan agar ringkasan per tim tidak bergantung pada anggota tim saat ini.
     */
    public function up(): void
    {
        Schema::table('disposition_recipients', function (Blueprint $table): void {
            $table->json('team_entry_ids')->nullable()->after('user_id');
        });

        // Backfill: tim tujuan disposisi yang (saat ini) beranggotakan penerima.
        $memberships = DB::table('forward_roster_members')
            ->whereNotNull('user_id')
            ->get(['forward_roster_entry_id', 'user_id'])
            ->groupBy('user_id')
            ->map(static fn ($rows): array => $rows->pluck('forward_roster_entry_id')->map('intval')->all());

        DB::table('disposition_recipients')
            ->join('dispositions', 'dispositions.id', '=', 'disposition_recipients.disposition_id')
            ->select('disposition_recipients.id', 'disposition_recipients.user_id', 'dispositions.forward_entry_ids')
            ->orderBy('disposition_recipients.id')
            ->chunk(500, function ($rows) use ($memberships): void {
                foreach ($rows as $row) {
                    $targets = array_map('intval', json_decode((string) $row->forward_entry_ids, true) ?: []);
                    $teams = array_values(array_intersect($targets, $memberships[$row->user_id] ?? []));

                    DB::table('disposition_recipients')
                        ->where('id', $row->id)
                        ->update(['team_entry_ids' => $teams === [] ? null : json_encode($teams)]);
                }
            });
    }

    public function down(): void
    {
        Schema::table('disposition_recipients', function (Blueprint $table): void {
            $table->dropColumn('team_entry_ids');
        });
    }
};
