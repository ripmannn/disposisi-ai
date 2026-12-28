import { createInertiaApp, router } from '@inertiajs/react';
import { registerServiceWorker } from '@/lib/push';
import { toast } from '@/lib/toast';

registerServiceWorker();

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';
// Tombol Back setelah login/logout ditangani oleh history encryption Inertia
// (config/inertia.php + Inertia::clearHistory() di controller auth): halaman
// dari sesi sebelumnya dimuat ulang dari server, lalu middleware auth/guest
// mengarahkan ke halaman yang sesuai. Tidak perlu "menendang" maju di sini.

// Umpan balik error global (jaringan / HTTP) sebagai toast.
router.on('networkError', () => {
    toast('Koneksi bermasalah. Periksa jaringan Anda lalu coba lagi.', 'error');
});

router.on('httpException', (event) => {
    const { status, data } = event.detail.response;

    let message = '';
    if (typeof data === 'object' && data !== null && 'message' in data) {
        const raw = (data as { message?: unknown }).message;
        if (typeof raw === 'string') {
            message = raw;
        }
    }

    toast(message || `Terjadi kesalahan (${status}).`, 'error');
});

// Flash dari server (fitur bawaan Inertia v3) ditampilkan sebagai toast.
// Flash Inertia dikirim sekali per respons dan tidak disimpan di history state
// browser, jadi toast tidak ter-trigger ulang saat user menekan tombol Back.
router.on('flash', (event) => {
    const { success, error } = event.detail.flash;

    if (success) {
        toast(success, 'success');
    }

    if (error) {
        toast(error, 'error');
    }
});

// Data hasil prefetch (hover link) bisa basi setelah ada perubahan data:
// buang semua cache prefetch setiap kali request non-GET (simpan, ACC,
// hapus, dll.) selesai, supaya halaman berikutnya selalu memakai data baru.
router.on('finish', (event) => {
    if (event.detail.visit.method !== 'get') {
        router.flushAll();
    }
});

void createInertiaApp({
    title: (title) => (title ? `${title} - ${appName}` : appName),
    defaults: {
        // Cache prefetch singkat: cukup untuk hover -> klik, tapi tidak
        // menampilkan data lama (mis. status ACC dari pengguna lain).
        prefetch: { cacheFor: '10s' },
    },
    progress: {
        color: '#4B5563',
    },
});
