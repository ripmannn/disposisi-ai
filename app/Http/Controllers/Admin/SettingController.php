<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\SystemSetting;
use App\Services\ActivityLogger;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SettingController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Admin/Settings', [
            'settings' => SystemSetting::query()->orderBy('group')->orderBy('id')->get(),
        ]);
    }

    public function update(Request $request, ActivityLogger $activityLogger): RedirectResponse
    {
        $validated = $request->validate([
            'settings' => ['required', 'array'],
            'settings.*.key' => ['required', 'string', 'exists:system_settings,key'],
            'settings.*.value' => ['nullable', 'string', 'max:1000'],
        ]);

        foreach ($validated['settings'] as $item) {
            SystemSetting::setValue($item['key'], $item['value'] ?? '');
        }

        $activityLogger->log(
            action: 'config_updated',
            module: 'settings',
            description: 'Memperbarui konfigurasi sistem ARSIFY AI.',
            newValues: ['keys' => array_column($validated['settings'], 'key')],
        );

        return back()->with('success', 'Konfigurasi sistem berhasil disimpan.');
    }
}
