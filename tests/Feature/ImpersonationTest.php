<?php

use App\Models\Role;
use App\Models\User;
use Database\Seeders\RbacSeeder;

beforeEach(function (): void {
    $this->seed(RbacSeeder::class);
});

test('only a real super admin may start or stop a role preview', function () {
    $admin = User::factory()->admin()->create();
    $pegawaiRole = Role::query()->where('slug', 'pegawai')->firstOrFail();

    $this->actingAs($admin)
        ->post("/impersonate/{$pegawaiRole->id}")
        ->assertForbidden();

    $this->actingAs($admin)
        ->post('/impersonate/stop')
        ->assertForbidden();
});

test('super admin previews another role and permissions follow', function () {
    $superAdmin = User::factory()->superAdmin()->create();
    $pegawaiRole = Role::query()->where('slug', 'pegawai')->firstOrFail();

    // Real Super Admin sees everything.
    $this->actingAs($superAdmin)->get('/admin/users')->assertOk();

    // Starting a preview records the chosen role in the session.
    $this->actingAs($superAdmin)
        ->post("/impersonate/{$pegawaiRole->id}")
        ->assertRedirect()
        ->assertSessionHas('impersonated_role_slug', 'pegawai');

    // As pegawai: no admin access, but the dashboard is still reachable.
    $this->actingAs($superAdmin)
        ->withSession(['impersonated_role_slug' => 'pegawai'])
        ->get('/admin/users')
        ->assertForbidden();

    $this->actingAs($superAdmin)
        ->withSession(['impersonated_role_slug' => 'pegawai'])
        ->get('/incoming-letters/create')
        ->assertForbidden();

    $this->actingAs($superAdmin)
        ->withSession(['impersonated_role_slug' => 'pegawai'])
        ->get('/dashboard')
        ->assertOk();

    // As sekretaris: administration stays closed, but letter entry opens.
    $this->actingAs($superAdmin)
        ->withSession(['impersonated_role_slug' => 'sekretaris'])
        ->get('/admin/users')
        ->assertForbidden();

    $this->actingAs($superAdmin)
        ->withSession(['impersonated_role_slug' => 'sekretaris'])
        ->get('/incoming-letters/create')
        ->assertOk();
});

test('stopping the preview restores full super admin access', function () {
    $superAdmin = User::factory()->superAdmin()->create();

    $this->actingAs($superAdmin)
        ->withSession(['impersonated_role_slug' => 'pegawai'])
        ->post('/impersonate/stop')
        ->assertRedirect()
        ->assertSessionMissing('impersonated_role_slug');

    $this->actingAs($superAdmin)->get('/admin/users')->assertOk();
});

test('super admin cannot preview the super admin role itself', function () {
    $superAdmin = User::factory()->superAdmin()->create();
    $superRole = Role::query()->where('slug', 'super_admin')->firstOrFail();

    $this->actingAs($superAdmin)
        ->post("/impersonate/{$superRole->id}")
        ->assertStatus(422);
});

test('super admin switches roles via shortcut paths and lands on the dashboard', function () {
    $superAdmin = User::factory()->superAdmin()->create();

    $expected = [
        'b' => 'kepala_biro',
        't' => 'ketua_tim',
        's' => 'sekretaris',
        'p' => 'pegawai',
    ];

    foreach ($expected as $code => $slug) {
        $this->actingAs($superAdmin)
            ->get("/{$code}")
            ->assertRedirect(route('dashboard'))
            ->assertSessionHas('impersonated_role_slug', $slug);
    }

    // /a returns to the real Super Admin and clears the preview.
    $this->actingAs($superAdmin)
        ->withSession(['impersonated_role_slug' => 'pegawai'])
        ->get('/a')
        ->assertRedirect(route('dashboard'))
        ->assertSessionMissing('impersonated_role_slug');
});

test('non super admin cannot use the role shortcut paths', function () {
    $sekretaris = User::factory()->sekretaris()->create();

    $this->actingAs($sekretaris)->get('/b')->assertForbidden();
});
