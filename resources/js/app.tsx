import { createInertiaApp, router } from '@inertiajs/react';
import { registerServiceWorker } from '@/lib/push';
import { toast } from '@/lib/toast';

registerServiceWorker();

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';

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

void createInertiaApp({
    title: (title) => (title ? `${title} - ${appName}` : appName),
    progress: {
        color: '#4B5563',
    },
});
