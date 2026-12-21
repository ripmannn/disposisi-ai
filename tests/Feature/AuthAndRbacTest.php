<?php

use App\Models\User;
use Database\Seeders\RbacSeeder;

beforeEach(function (): void {
    $this->seed(RbacSeeder::class);
});

test('active user can login and logout with activity logs', function () {
    $user = User::factory()->withRole('sekretaris')->create([
        'email' => 'admin-test@arsify.go.id',
    ]);

    $response = $this->post('/login', [
        'email' => 'admin-test@arsify.go.id',
        'password' => 'password',
    ]);

    $response->assertRedirect(route('dashboard'))
        ->assertSessionHas('success', "Selamat datang, {$user->name}!")
        ->assertSessionMissing('open_notifications');
    $this->assertAuthenticatedAs($user);

    $this->assertDatabaseHas('activity_logs', [
        'user_id' => $user->id,
        'action' => 'login',
        'module' => 'auth',
    ]);

    $this->post('/logout')
        ->assertRedirect(route('login'))
        ->assertSessionHas('success', 'Anda berhasil keluar. Sampai jumpa!');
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
    $admin = User::factory()->withRole('sekretaris')->create();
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
        ->and($admin->hasRole('sekretaris'))->toBeTrue()
        ->and($pimpinan->hasRole('kepala_biro'))->toBeTrue()
        ->and($pegawai->hasRole('pegawai'))->toBeTrue()
        ->and($pegawai->sso_provider)->toBe('bps')
        ->and($pegawai->sso_subject)->toBe('bps-sub-001')
        ->and($pegawai->employee_id)->not->toBeNull();
});

test('admin and super admin can edit employee data while pegawai and pimpinan cannot', function () {
    $superAdmin = User::factory()->superAdmin()->create();
    $admin = User::factory()->admin()->create();
    $pimpinan = User::factory()->pimpinan()->create();
    $pegawai = User::factory()->pegawai()->create();
    $target = User::factory()->pegawai()->create([
        'name' => 'Pegawai Lama',
        'position' => 'Staf Awal',
    ]);

    $this->actingAs($pegawai)
        ->put("/master/employees/{$target->id}", [
            'name' => 'Diubah Pegawai',
            'email' => $target->email,
        ])
        ->assertForbidden();

    $this->actingAs($pimpinan)
        ->put("/master/employees/{$target->id}", [
            'name' => 'Diubah Pimpinan',
            'email' => $target->email,
        ])
        ->assertForbidden();

    // Admin cannot modify Super Admin account.
    $this->actingAs($admin)
        ->put("/master/employees/{$superAdmin->id}", [
            'name' => 'Diubah Admin',
            'email' => $superAdmin->email,
        ])
        ->assertForbidden();

    // Admin can update regular employee.
    $this->actingAs($admin)
        ->put("/master/employees/{$target->id}", [
            'name' => 'Pegawai Baru',
            'email' => $target->email,
            'employee_id' => '199501012020011009',
            'position' => 'Arsiparis Ahli Pertama',
            'unit' => 'Bagian Tata Usaha Sestama',
            'phone' => '08123456789',
            'is_active' => true,
        ])
        ->assertRedirect();

    expect($target->fresh()?->name)->toBe('Pegawai Baru')
        ->and($target->fresh()?->position)->toBe('Arsiparis Ahli Pertama');

    // Super Admin can also update employee (including admin).
    $this->actingAs($superAdmin)
        ->put("/master/employees/{$target->id}", [
            'name' => 'Pegawai Final',
            'email' => $target->email,
            'is_active' => false,
        ])
        ->assertRedirect();

    expect($target->fresh()?->name)->toBe('Pegawai Final')
        ->and($target->fresh()?->is_active)->toBeFalse();

    $this->assertDatabaseHas('activity_logs', [
        'action' => 'update',
        'module' => 'employees',
        'record_id' => $target->id,
    ]);
});
