<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Pengingat harian: tenggat disposisi dan kegiatan yang akan berlangsung.
Schedule::command('arsify:notify-disposition-due')->dailyAt('07:00');
Schedule::command('arsify:notify-event-reminder')->dailyAt('07:00');

// Sekali sehari: ingatkan notifikasi yang belum ditandai dibaca agar tetap ditindaklanjuti.
Schedule::command('arsify:notify-unread')->dailyAt('08:00');
