<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\Role;
use App\Models\User;
use App\Services\ActivityLogger;
use App\Support\LoginWelcome;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Inertia\Inertia;

class BpsSsoController extends Controller
{
    public function redirect(Request $request): RedirectResponse
    {
        if (! config('arsify.sso.bps_enabled')) {
            return redirect()->route('login')->withErrors([
                'email' => 'Integrasi SSO BPS belum diaktifkan pada konfigurasi sistem.',
            ]);
        }

        $state = Str::random(40);
        $request->session()->put('bps_sso_state', $state);

        $query = http_build_query([
            'client_id' => config('arsify.sso.client_id'),
            'redirect_uri' => config('arsify.sso.redirect_uri'),
            'response_type' => 'code',
            'scope' => 'openid profile email',
            'state' => $state,
        ]);

        return redirect()->away(rtrim((string) config('arsify.sso.authorize_url'), '?').'?'.$query);
    }

    public function callback(Request $request, ActivityLogger $activityLogger): RedirectResponse
    {
        if (! config('arsify.sso.bps_enabled')) {
            return redirect()->route('login')->withErrors([
                'email' => 'Integrasi SSO BPS tidak aktif.',
            ]);
        }

        $expectedState = (string) $request->session()->pull('bps_sso_state', '');
        if ($expectedState === '' || $request->string('state')->toString() !== $expectedState) {
            return redirect()->route('login')->withErrors([
                'email' => 'Validasi sesi SSO BPS gagal.',
            ]);
        }

        $code = $request->string('code')->toString();
        if ($code === '') {
            return redirect()->route('login')->withErrors([
                'email' => 'Kode otorisasi SSO BPS tidak ditemukan.',
            ]);
        }

        $tokenResponse = Http::asForm()->post((string) config('arsify.sso.token_url'), [
            'grant_type' => 'authorization_code',
            'client_id' => config('arsify.sso.client_id'),
            'client_secret' => config('arsify.sso.client_secret'),
            'redirect_uri' => config('arsify.sso.redirect_uri'),
            'code' => $code,
        ]);

        if (! $tokenResponse->successful()) {
            return redirect()->route('login')->withErrors([
                'email' => 'Gagal menukar token dengan server SSO BPS.',
            ]);
        }

        $accessToken = (string) $tokenResponse->json('access_token');
        $userInfo = Http::withToken($accessToken)
            ->get((string) config('arsify.sso.userinfo_url'));

        if (! $userInfo->successful()) {
            return redirect()->route('login')->withErrors([
                'email' => 'Gagal mengambil profil pengguna dari SSO BPS.',
            ]);
        }

        $email = (string) $userInfo->json('email');
        $subject = (string) $userInfo->json('sub');
        $name = (string) ($userInfo->json('name') ?? $email);

        $user = User::query()
            ->where('sso_provider', 'bps')
            ->where('sso_subject', $subject)
            ->orWhere('email', $email)
            ->first();

        if ($user === null) {
            $user = User::query()->create([
                'name' => $name,
                'email' => $email,
                'employee_id' => $userInfo->json('nip') ?: null,
                'sso_provider' => 'bps',
                'sso_subject' => $subject,
                'is_active' => true,
                'password' => Str::random(32),
                'email_verified_at' => now(),
            ]);

            $defaultRole = Role::query()->where('slug', 'pegawai')->first();
            if ($defaultRole !== null) {
                $user->roles()->syncWithoutDetaching([$defaultRole->id]);
            }
        }

        if (! $user->is_active) {
            return redirect()->route('login')->withErrors([
                'email' => 'Akun SSO Anda tidak aktif.',
            ]);
        }

        Auth::login($user);
        $request->session()->regenerate();

        $activityLogger->log(
            action: 'login',
            module: 'auth',
            recordId: $user->id,
            description: "Pengguna {$user->name} masuk via SSO BPS.",
            actor: $user,
        );

        Inertia::clearHistory();

        return redirect()->intended(route('dashboard'))
            ->with('success', LoginWelcome::handle($user));
    }
}
