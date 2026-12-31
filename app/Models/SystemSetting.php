<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;

/**
 * @property int $id
 * @property string $key
 * @property string|null $value
 * @property string $group
 * @property string $type
 * @property string $label
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['key', 'value', 'group', 'type', 'label'])]
class SystemSetting extends Model
{
    public const CACHE_KEY = 'system_settings.all';

    protected static function booted(): void
    {
        static::saved(static fn () => static::flushCache());
        static::deleted(static fn () => static::flushCache());
    }

    public static function getValue(string $key, ?string $default = null): ?string
    {
        return self::allValues()[$key] ?? $default;
    }

    public static function setValue(string $key, ?string $value): void
    {
        // Query builder tidak memicu event model, jadi cache dibersihkan manual.
        static::query()->where('key', $key)->update(['value' => $value]);
        static::flushCache();
    }

    public static function flushCache(): void
    {
        Cache::memo()->forget(self::CACHE_KEY);
    }

    /**
     * Semua pengaturan (key => value), dimuat sekali lalu disimpan di cache
     * sampai ada perubahan. Cache::memo() menyimpan salinan di memori hanya
     * selama satu request/job (direset otomatis), sehingga queue worker yang
     * berjalan lama tetap membaca nilai terbaru.
     *
     * @return array<string, string|null>
     */
    private static function allValues(): array
    {
        return Cache::memo()->rememberForever(
            self::CACHE_KEY,
            static fn (): array => static::query()->pluck('value', 'key')->all(),
        );
    }
}
