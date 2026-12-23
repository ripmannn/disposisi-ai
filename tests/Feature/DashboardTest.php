<?php

use App\Models\Disposition;
use App\Models\IncomingLetter;
use App\Models\User;
use Database\Seeders\RbacSeeder;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function (): void {
    $this->seed(RbacSeeder::class);
});

test('dashboard scope and recent panels adapt to the role', function () {
    $sekretaris = User::factory()->sekretaris()->create();
    $kepalaBiro = User::factory()->kepalaBiro()->create();
    $ketuaTim = User::factory()->ketuaTim()->create();

    $letter = IncomingLetter::factory()->create(['created_by' => $sekretaris->id]);
    Disposition::factory()->create([
        'incoming_letter_id' => $letter->id,
        'instruction' => 'Tindak lanjuti.',
        'created_by' => $kepalaBiro->id,
    ]);

    // Sekretaris: progres per tim + statistik surat (tren & daftar terbaru).
    $this->actingAs($sekretaris)->get('/dashboard')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('disposition_scope', 'team')
            ->where('visibility.letter_stats', true)
            ->where('visibility.disposition_overview', true)
            ->missing('monthly_trend')
            ->loadDeferredProps(fn (Assert $reload) => $reload
                ->has('monthly_trend', 6)
                ->has('recent_incoming')
                ->has('team_progress')
            )
        );

    // Kepala Biro: semua disposisi + ikhtisar tahap; tanpa statistik surat.
    $this->actingAs($kepalaBiro)->get('/dashboard')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('disposition_scope', 'all')
            ->where('visibility.letter_stats', false)
            ->where('visibility.disposition_overview', true)
            // Daftar panel dimuat sebagai deferred prop setelah halaman tampil.
            ->missing('recent_dispositions')
            ->has('kpis')
            ->loadDeferredProps('panels', fn (Assert $reload) => $reload
                ->has('recent_dispositions', 1)
            )
        );

    // Ketua Tim / Pegawai: hanya tugas sendiri; tanpa statistik surat & ikhtisar tahap.
    $this->actingAs($ketuaTim)->get('/dashboard')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('disposition_scope', 'own')
            ->where('visibility.letter_stats', false)
            ->where('visibility.disposition_overview', false)
        );
});
