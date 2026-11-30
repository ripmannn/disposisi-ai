<?php

use App\Models\User;
use Database\Seeders\RbacSeeder;

beforeEach(function (): void {
    $this->seed(RbacSeeder::class);
});

test('active user can login and logout with activity logs', function () {
    $user = User::factory()->withRole('admin')->create([
        'email' => 'admin-test@arsify.go.id',
    ]);

    $response = $this->post('/login', [
        'email' => 'admin-test@arsify.go.id',
        'password' => 'password',
    ]);

    $response->assertRedirect(route('dashboard'));
    $this->assertAuthenticatedAs($user);

    $this->assertDatabaseHas('activity_logs', [
        'user_id' => $user->id,
        'action' => 'login',
        'module' => 'auth',
    ]);

    $this->post('/logout')->assertRedirect(route('login'));
    $this->assertGuest();

    $this->assertDatabaseHas('activity_logs', [
        'user_id' => $user->id,
        'action' => 'logout',
        'module' => 'auth',
    ]);
});

test('inactive user is rejected on login', function () {
    User::factory()->inactive()->withRole('pegawai')->create([
        'email' => 'inactive@arsify.go.id',
    ]);

    $response = $this->post('/login', [
        'email' => 'inactive@arsify.go.id',
        'password' => 'password',
    ]);

    $response->assertSessionHasErrors('email');
    $this->assertGuest();
});

test('rbac enforces role access boundaries across modules', function () {
    $pegawai = User::factory()->withRole('pegawai')->create();
    $admin = User::factory()->withRole('admin')->create();
    $superAdmin = User::factory()->withRole('super_admin')->create();

    $this->actingAs($pegawai)->get('/dashboard')->assertOk();
    $this->actingAs($pegawai)->get('/admin/users')->assertForbidden();
    $this->actingAs($pegawai)->get('/admin/activity-logs')->assertForbidden();
    $this->actingAs($pegawai)->get('/admin/settings')->assertForbidden();
    $this->actingAs($pegawai)->get('/incoming-letters/create')->assertForbidden();

    $this->actingAs($admin)->get('/incoming-letters/create')->assertOk();
    $this->actingAs($admin)->get('/admin/users')->assertForbidden();

    $this->actingAs($superAdmin)->get('/admin/users')->assertOk();
    $this->actingAs($superAdmin)->get('/admin/roles')->assertOk();
    $this->actingAs($superAdmin)->get('/admin/activity-logs')->assertOk();
    $this->actingAs($superAdmin)->get('/admin/settings')->assertOk();
});

test('user factory role and sso states create valid users', function () {
    $superAdmin = User::factory()->superAdmin()->create();
    $admin = User::factory()->admin()->create();
    $pimpinan = User::factory()->pimpinan()->create();
    $pegawai = User::factory()->pegawai()->ssoBps('bps-sub-001')->create();

    expect($superAdmin->hasRole('super_admin'))->toBeTrue()
        ->and($admin->hasRole('admin'))->toBeTrue()
        ->and($pimpinan->hasRole('pimpinan'))->toBeTrue()
        ->and($pegawai->hasRole('pegawai'))->toBeTrue()
        ->and($pegawai->sso_provider)->toBe('bps')
        ->and($pegawai->sso_subject)->toBe('bps-sub-001')
        ->and($pegawai->employee_id)->not->toBeNull();
});
