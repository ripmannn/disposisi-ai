import { toast } from '@/lib/toast';

type HttpLikeError = {
    name?: string;
    response?: { status?: number; data?: unknown };
};

/**
 * `useHttp` hanya menangani 422 (validasi); status lain (403, 429, 500, …)
 * dilempar sebagai error. Pasang di `.catch()` agar pengguna melihat pesan
 * dari server alih-alih halaman diam:
 *
 *     void http.post(url, opts).catch(notifyHttpError);
 */
export function notifyHttpError(error: unknown): void {
    const err = (error ?? {}) as HttpLikeError;

    if (err.name === 'HttpCancelledError' || err.name === 'AbortError') {
        return;
    }

    const status = err.response?.status;
    if (status === undefined) {
        toast(
            'Koneksi bermasalah. Periksa jaringan Anda lalu coba lagi.',
            'error',
        );

        return;
    }

    toast(
        serverMessage(err.response?.data) ?? fallbackMessage(status),
        'error',
    );
}

function serverMessage(data: unknown): string | null {
    let parsed = data;
    if (typeof data === 'string') {
        try {
            parsed = JSON.parse(data);
        } catch {
            return null;
        }
    }

    if (typeof parsed === 'object' && parsed !== null && 'message' in parsed) {
        const message = (parsed as { message?: unknown }).message;

        return typeof message === 'string' && message !== '' ? message : null;
    }

    return null;
}

function fallbackMessage(status: number): string {
    if (status === 403) {
        return 'Anda tidak memiliki akses untuk tindakan ini.';
    }
    if (status === 419) {
        return 'Sesi Anda kedaluwarsa. Muat ulang halaman lalu coba lagi.';
    }
    if (status === 429) {
        return 'Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.';
    }

    return `Terjadi kesalahan (${status}). Coba lagi.`;
}
