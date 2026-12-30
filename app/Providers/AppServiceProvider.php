<?php

namespace App\Providers;

use App\Models\Disposition;
use App\Models\Event;
use App\Models\IncomingLetter;
use App\Models\OutgoingLetter;
use App\Models\User;
use App\Policies\DispositionPolicy;
use App\Policies\EventPolicy;
use App\Policies\IncomingLetterPolicy;
use App\Policies\OutgoingLetterPolicy;
use Carbon\CarbonImmutable;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();
        $this->configureAuthorization();
        $this->configureRateLimiting();
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : Password::min(8),
        );
    }

    protected function configureAuthorization(): void
    {
        Gate::before(function (User $user, string $ability): ?bool {
            if ($user->isSuperAdmin()) {
                return true;
            }

            return null;
        });

        Gate::policy(IncomingLetter::class, IncomingLetterPolicy::class);
        Gate::policy(OutgoingLetter::class, OutgoingLetterPolicy::class);
        Gate::policy(Disposition::class, DispositionPolicy::class);
        Gate::policy(Event::class, EventPolicy::class);
    }

    protected function configureRateLimiting(): void
    {
        RateLimiter::for('login', function (Request $request): Limit {
            $email = Str::lower($request->string('email')->toString());

            return Limit::perMinute(10)->by(Str::transliterate($email.'|'.$request->ip()));
        });

        // Tanya AI: tiap pertanyaan memanggil Gemini, jadi dibatasi per pengguna
        // (per menit untuk spam, per hari untuk biaya).
        RateLimiter::for('ai-chat', function (Request $request): array {
            $key = 'ai-chat|'.($request->user()?->getAuthIdentifier() ?? $request->ip());
            $tooMany = static fn (string $message) => static fn (Request $request, array $headers) => response()->json(
                ['message' => $message],
                429,
                $headers,
            );

            return [
                Limit::perMinute(max(1, (int) config('arsify.ai.chat_per_minute', 10)))
                    ->by($key.'|minute')
                    ->response($tooMany('Terlalu banyak pertanyaan dalam waktu singkat. Tunggu sebentar lalu coba lagi.')),
                Limit::perDay(max(1, (int) config('arsify.ai.chat_per_day', 200)))
                    ->by($key.'|day')
                    ->response($tooMany('Batas pertanyaan Tanya AI hari ini sudah tercapai. Coba lagi besok.')),
            ];
        });
    }
}
