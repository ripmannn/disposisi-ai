<?php

namespace Database\Factories;

use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    /**
     * The current password being used by the factory.
     */
    protected static ?string $password;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'employee_id' => fake()->unique()->numerify('199########00###'),
            'position' => fake()->randomElement([
                'Analis Kebijakan Ahli Pertama',
                'Pranata Komputer Ahli Muda',
                'Arsiparis Terampil',
                'Penelaah Teknis Kebijakan',
                'Pengolah Data Kesekretariatan',
            ]),
            'unit' => fake()->randomElement([
                'Sekretariat Utama',
                'Biro Umum & Kesekretariatan',
                'Bagian Tata Usaha Sestama',
                'Subbagian Protokol & Persuratan',
                'Biro Perencanaan',
            ]),
            'phone' => fake()->numerify('08##########'),
            'is_active' => true,
            'sso_provider' => null,
            'sso_subject' => null,
            'email_verified_at' => now(),
            'password' => static::$password ??= Hash::make('password'),
            'remember_token' => Str::random(10),
        ];
    }

    /**
     * Indicate that the model's email address should be unverified.
     */
    public function unverified(): static
    {
        return $this->state(fn (array $attributes): array => [
            'email_verified_at' => null,
        ]);
    }

    /**
     * Indicate that the user account is inactive / deactivated.
     */
    public function inactive(): static
    {
        return $this->state(fn (array $attributes): array => [
            'is_active' => false,
        ]);
    }

    /**
     * Indicate that the user authenticates via BPS SSO.
     */
    public function ssoBps(?string $subject = null): static
    {
        return $this->state(fn (array $attributes): array => [
            'sso_provider' => 'bps',
            'sso_subject' => $subject ?? Str::uuid()->toString(),
        ]);
    }

    /**
     * Assign a role slug (super_admin, sekretaris, kepala_biro, ketua_tim, pegawai) after creation.
     */
    public function withRole(string $roleSlug): static
    {
        return $this->afterCreating(function (User $user) use ($roleSlug): void {
            $role = Role::query()->where('slug', $roleSlug)->first();

            if ($role !== null) {
                $user->roles()->syncWithoutDetaching([$role->id]);
            }
        });
    }

    public function superAdmin(): static
    {
        return $this->state(fn (array $attributes): array => [
            'position' => 'Administrator Sistem Utama',
            'unit' => 'Biro Umum & Kesekretariatan',
        ])->withRole('super_admin');
    }

    public function admin(): static
    {
        return $this->sekretaris();
    }

    public function sekretaris(): static
    {
        return $this->state(fn (array $attributes): array => [
            'position' => 'Sekretaris Tata Usaha',
            'unit' => 'Bagian Tata Usaha Sestama',
        ])->withRole('sekretaris');
    }

    public function pimpinan(): static
    {
        return $this->kepalaBiro();
    }

    public function kepalaBiro(): static
    {
        return $this->state(fn (array $attributes): array => [
            'position' => 'Kepala Biro',
            'unit' => 'Biro Sumber Daya Manusia',
        ])->withRole('kepala_biro');
    }

    public function ketuaTim(): static
    {
        return $this->state(fn (array $attributes): array => [
            'position' => 'Ketua Tim',
            'unit' => 'Biro Sumber Daya Manusia',
        ])->withRole('ketua_tim');
    }

    public function pegawai(): static
    {
        return $this->state(fn (array $attributes): array => [
            'position' => 'Analis Kebijakan Ahli Pertama',
            'unit' => 'Subbagian Protokol & Persuratan',
        ])->withRole('pegawai');
    }
}
