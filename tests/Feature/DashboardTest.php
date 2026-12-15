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

    // Sekretaris: progres per tim + panel "Surat Masuk Terbaru".
    $this->actingAs($sekretaris)->get('/dashboard')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('disposition_scope', 'team')
            ->where('can_see_recent_incoming', true)
        );

    // Kepala Biro: semua disposisi, tanpa panel surat masuk terbaru.
    $this->actingAs($kepalaBiro)->get('/dashboard')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('disposition_scope', 'all')
            ->where('can_see_recent_incoming', false)
            ->has('recent_dispositions', 1)
        );

    // Ketua Tim / Pegawai: hanya tugas sendiri, tanpa panel surat masuk terbaru.
    $this->actingAs($ketuaTim)->get('/dashboard')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('disposition_scope', 'own')
            ->where('can_see_recent_incoming', false)
        );
});
