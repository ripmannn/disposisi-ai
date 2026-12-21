<?php

use App\Http\Controllers\Admin\ActivityLogController;
use App\Http\Controllers\Admin\ForwardRosterController;
use App\Http\Controllers\Admin\RoleController;
use App\Http\Controllers\Admin\SettingController;
use App\Http\Controllers\Admin\UserController;
use App\Http\Controllers\AiAssistantController;
use App\Http\Controllers\Auth\AuthenticatedSessionController;
use App\Http\Controllers\Auth\BpsSsoController;
use App\Http\Controllers\Auth\PasswordResetController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DispositionController;
use App\Http\Controllers\EventController;
use App\Http\Controllers\ImpersonationController;
use App\Http\Controllers\IncomingLetterController;
use App\Http\Controllers\Master\ClassificationController;
use App\Http\Controllers\Master\EmployeeController;
use App\Http\Controllers\Master\LetterLevelController;
use App\Http\Controllers\Master\ManuscriptTypeController;
use App\Http\Controllers\Master\SenderController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\OutgoingLetterController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\PushSubscriptionController;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    if (Auth::check()) {
        return redirect()->route('dashboard');
    }

    return redirect()->route('login');
})->name('home');

Route::middleware('guest')->group(function (): void {
    Route::get('/login', [AuthenticatedSessionController::class, 'create'])->name('login');
    Route::post('/login', [AuthenticatedSessionController::class, 'store'])->name('login.store');

    Route::get('/forgot-password', [PasswordResetController::class, 'create'])->name('password.request');
    Route::post('/forgot-password', [PasswordResetController::class, 'store'])->name('password.email');
    Route::get('/reset-password/{token}', [PasswordResetController::class, 'edit'])->name('password.reset');
    Route::post('/reset-password', [PasswordResetController::class, 'update'])->name('password.update');

    Route::get('/auth/bps/redirect', [BpsSsoController::class, 'redirect'])->name('sso.bps.redirect');
    Route::get('/auth/bps/callback', [BpsSsoController::class, 'callback'])->name('sso.bps.callback');
});

Route::middleware(['auth', 'active'])->group(function (): void {
    Route::post('/logout', [AuthenticatedSessionController::class, 'destroy'])->name('logout');

    // Pratinjau UI per peran (khusus Super Admin).
    Route::post('/impersonate/stop', [ImpersonationController::class, 'stop'])->name('impersonate.stop');
    Route::post('/impersonate/{role}', [ImpersonationController::class, 'start'])
        ->whereNumber('role')
        ->name('impersonate.start');

    Route::get('/dashboard', [DashboardController::class, 'index'])
        ->middleware('permission:dashboard.view')
        ->name('dashboard');

    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::put('/profile/password', [ProfileController::class, 'updatePassword'])->name('profile.password');

    // Notifikasi in-app
    Route::get('/notifications', [NotificationController::class, 'index'])->name('notifications.index');
    Route::post('/notifications/read-all', [NotificationController::class, 'markAllAsRead'])->name('notifications.read-all');
    Route::post('/notifications/{notification}/read', [NotificationController::class, 'markAsRead'])->name('notifications.read');

    // Web Push (notifikasi perangkat)
    Route::post('/push-subscriptions', [PushSubscriptionController::class, 'store'])->name('push-subscriptions.store');
    Route::delete('/push-subscriptions', [PushSubscriptionController::class, 'destroy'])->name('push-subscriptions.destroy');
    Route::post('/push-subscriptions/test', [PushSubscriptionController::class, 'test'])
        ->middleware('throttle:6,1')
        ->name('push-subscriptions.test');

    // Surat Masuk
    Route::resource('incoming-letters', IncomingLetterController::class);
    Route::post('/incoming-letters/{incomingLetter}/verify', [IncomingLetterController::class, 'verify'])
        ->name('incoming-letters.verify');
    Route::get('/incoming-letters/{incomingLetter}/preview', [IncomingLetterController::class, 'preview'])
        ->name('incoming-letters.preview');

    // Surat Keluar
    Route::resource('outgoing-letters', OutgoingLetterController::class);
    Route::get('/outgoing-letters/{outgoingLetter}/preview', [OutgoingLetterController::class, 'preview'])
        ->name('outgoing-letters.preview');

    // Disposisi
    Route::resource('dispositions', DispositionController::class);
    Route::post('/dispositions/{disposition}/transition', [DispositionController::class, 'transition'])
        ->name('dispositions.transition');

    // Jadwal Kegiatan Sestama
    Route::get('/events', [EventController::class, 'index'])->name('events.index');
    Route::post('/events', [EventController::class, 'store'])->name('events.store');
    Route::put('/events/{event}', [EventController::class, 'update'])->name('events.update');
    Route::patch('/events/{event}/reschedule', [EventController::class, 'reschedule'])->name('events.reschedule');
    Route::delete('/events/{event}', [EventController::class, 'destroy'])->name('events.destroy');

    // Tanya AI
    Route::get('/ai-assistant', [AiAssistantController::class, 'index'])
        ->middleware('permission:ai_assistant.use')
        ->name('ai-assistant.index');

    // Master Data
    Route::prefix('master')->name('master.')->middleware('permission:master.view')->group(function (): void {
        Route::get('/classifications', [ClassificationController::class, 'index'])->name('classifications.index');
        Route::post('/classifications', [ClassificationController::class, 'store'])
            ->middleware('permission:master.manage')->name('classifications.store');
        Route::put('/classifications/{classification}', [ClassificationController::class, 'update'])
            ->middleware('permission:master.manage')->name('classifications.update');
        Route::delete('/classifications/{classification}', [ClassificationController::class, 'destroy'])
            ->middleware('permission:master.manage')->name('classifications.destroy');

        Route::get('/manuscript-types', [ManuscriptTypeController::class, 'index'])->name('manuscript-types.index');
        Route::post('/manuscript-types', [ManuscriptTypeController::class, 'store'])
            ->middleware('permission:master.manage')->name('manuscript-types.store');
        Route::put('/manuscript-types/{manuscriptType}', [ManuscriptTypeController::class, 'update'])
            ->middleware('permission:master.manage')->name('manuscript-types.update');
        Route::delete('/manuscript-types/{manuscriptType}', [ManuscriptTypeController::class, 'destroy'])
            ->middleware('permission:master.manage')->name('manuscript-types.destroy');

        Route::get('/letter-levels', [LetterLevelController::class, 'index'])->name('letter-levels.index');
        Route::post('/letter-levels', [LetterLevelController::class, 'store'])
            ->middleware('permission:master.manage')->name('letter-levels.store');
        Route::put('/letter-levels/{letterLevel}', [LetterLevelController::class, 'update'])
            ->middleware('permission:master.manage')->name('letter-levels.update');
        Route::delete('/letter-levels/{letterLevel}', [LetterLevelController::class, 'destroy'])
            ->middleware('permission:master.manage')->name('letter-levels.destroy');

        Route::get('/senders', [SenderController::class, 'index'])->name('senders.index');
        Route::post('/senders', [SenderController::class, 'store'])
            ->middleware('permission:master.manage')->name('senders.store');
        Route::put('/senders/{sender}', [SenderController::class, 'update'])
            ->middleware('permission:master.manage')->name('senders.update');
        Route::delete('/senders/{sender}', [SenderController::class, 'destroy'])
            ->middleware('permission:master.manage')->name('senders.destroy');

        Route::get('/employees', [EmployeeController::class, 'index'])->name('employees.index');
        Route::put('/employees/{employee}', [EmployeeController::class, 'update'])
            ->middleware('permission:master.manage')->name('employees.update');
    });

    // Administrator
    Route::prefix('admin')->name('admin.')->group(function (): void {
        Route::middleware('permission:users.manage')->group(function (): void {
            Route::get('/users', [UserController::class, 'index'])->name('users.index');
            Route::post('/users', [UserController::class, 'store'])->name('users.store');
            Route::put('/users/{user}', [UserController::class, 'update'])->name('users.update');
            Route::delete('/users/{user}', [UserController::class, 'destroy'])->name('users.destroy');

            // Daftar "Diteruskan kepada" pada lembar disposisi.
            Route::post('/roster', [ForwardRosterController::class, 'store'])->name('roster.store');
            Route::put('/roster/{entry}', [ForwardRosterController::class, 'update'])->name('roster.update');
            Route::delete('/roster/{entry}', [ForwardRosterController::class, 'destroy'])->name('roster.destroy');
            Route::patch('/roster/{entry}/move', [ForwardRosterController::class, 'move'])->name('roster.move');
        });

        Route::middleware('permission:roles.manage')->group(function (): void {
            Route::get('/roles', [RoleController::class, 'index'])->name('roles.index');
            Route::put('/roles/{role}', [RoleController::class, 'update'])->name('roles.update');
        });

        Route::get('/activity-logs', [ActivityLogController::class, 'index'])
            ->middleware('permission:activity_logs.view')
            ->name('activity-logs.index');

        Route::middleware('permission:settings.manage')->group(function (): void {
            Route::get('/settings', [SettingController::class, 'index'])->name('settings.index');
            Route::put('/settings', [SettingController::class, 'update'])->name('settings.update');
        });
    });

    // Pintasan pratinjau peran untuk Super Admin: /a /b /t /s /p (lihat peran).
    Route::get('/{roleCode}', [ImpersonationController::class, 'switchByCode'])
        ->whereIn('roleCode', ['a', 'b', 't', 's', 'p'])
        ->name('role-preview');
});
