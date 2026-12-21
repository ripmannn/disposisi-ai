<?php

namespace App\Models;

use App\Services\ImpersonationService;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use NotificationChannels\WebPush\HasPushSubscriptions;

/**
 * @property int $id
 * @property string $name
 * @property string $email
 * @property string|null $employee_id
 * @property string|null $position
 * @property string|null $unit
 * @property string|null $phone
 * @property bool $is_active
 * @property string|null $sso_provider
 * @property string|null $sso_subject
 * @property Carbon|null $email_verified_at
 * @property string $password
 * @property string|null $remember_token
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'name',
    'email',
    'employee_id',
    'position',
    'unit',
    'phone',
    'is_active',
    'sso_provider',
    'sso_subject',
    'password',
])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, HasPushSubscriptions, Notifiable;

    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'is_active' => true,
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'is_active' => 'boolean',
            'password' => 'hashed',
        ];
    }

    /**
     * @return BelongsToMany<Role, $this>
     */
    public function roles(): BelongsToMany
    {
        return $this->belongsToMany(Role::class, 'role_user');
    }

    /**
     * @return HasMany<IncomingLetter, $this>
     */
    public function incomingLetters(): HasMany
    {
        return $this->hasMany(IncomingLetter::class, 'created_by');
    }

    /**
     * @return HasMany<OutgoingLetter, $this>
     */
    public function outgoingLetters(): HasMany
    {
        return $this->hasMany(OutgoingLetter::class, 'created_by');
    }

    /**
     * @return HasMany<DispositionRecipient, $this>
     */
    public function dispositionAssignments(): HasMany
    {
        return $this->hasMany(DispositionRecipient::class, 'user_id');
    }

    /**
     * @return BelongsToMany<Event, $this>
     */
    public function participatingEvents(): BelongsToMany
    {
        return $this->belongsToMany(Event::class, 'event_participants');
    }

    /**
     * @return HasMany<AiConversation, $this>
     */
    public function aiConversations(): HasMany
    {
        return $this->hasMany(AiConversation::class, 'user_id');
    }

    /**
     * Scope active Biro SDM Ketua Tim (role: ketua_tim) used in disposition routing.
     *
     * @param  Builder<User>  $query
     * @return Builder<User>
     */
    #[Scope]
    protected function ketuaTeams(Builder $query): Builder
    {
        return $query
            ->where('is_active', true)
            ->where('unit', 'Biro Sumber Daya Manusia')
            ->whereHas('roles', static fn (Builder $roleQuery): Builder => $roleQuery->where('slug', 'ketua_tim'))
            ->orderBy('id');
    }

    public function hasRole(string $slug): bool
    {
        $impersonated = $this->impersonatedRole();

        if ($impersonated !== null) {
            return $impersonated->slug === $slug;
        }

        return $this->roles->contains('slug', $slug);
    }

    public function isSuperAdmin(): bool
    {
        return $this->hasRole('super_admin');
    }

    /**
     * The role a Super Admin is currently previewing, if any.
     */
    private function impersonatedRole(): ?Role
    {
        return app(ImpersonationService::class)->role();
    }

    public function hasPermission(string $permissionSlug): bool
    {
        $impersonated = $this->impersonatedRole();

        if ($impersonated !== null) {
            $impersonated->loadMissing('permissions');

            return $impersonated->permissions->contains('slug', $permissionSlug);
        }

        if ($this->roles->contains('slug', 'super_admin')) {
            return true;
        }

        $this->loadMissing('roles.permissions');

        foreach ($this->roles as $role) {
            if ($role->permissions->contains('slug', $permissionSlug)) {
                return true;
            }
        }

        return false;
    }

    /**
     * @return list<string>
     */
    public function permissionSlugs(): array
    {
        $impersonated = $this->impersonatedRole();

        if ($impersonated !== null) {
            $impersonated->loadMissing('permissions');

            return array_values(
                $impersonated->permissions
                    ->pluck('slug')
                    ->map(static fn (mixed $slug): string => (string) $slug)
                    ->all(),
            );
        }

        $this->loadMissing('roles.permissions');

        if ($this->roles->contains('slug', 'super_admin')) {
            return array_values(
                Permission::query()
                    ->pluck('slug')
                    ->map(static fn (mixed $slug): string => (string) $slug)
                    ->all(),
            );
        }

        return array_values(
            $this->roles
                ->flatMap(static fn (Role $role) => $role->permissions->pluck('slug'))
                ->map(static fn (mixed $slug): string => (string) $slug)
                ->unique()
                ->all(),
        );
    }
}
