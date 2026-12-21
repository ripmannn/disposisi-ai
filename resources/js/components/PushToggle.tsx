import { usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import {
    disablePush,
    enablePush,
    getPushState,
    sendTestPush,
} from '@/lib/push';
import type { PushState } from '@/lib/push';
import { toast } from '@/lib/toast';
import type { SharedPageProps } from '@/types/auth';

const hints: Partial<Record<PushState, string>> = {
    unsupported:
        'Browser ini belum mendukung notifikasi perangkat (butuh HTTPS atau localhost).',
    'needs-install':
        'Di iPhone: ketuk Bagikan → "Tambah ke Layar Utama", lalu buka ARSIFY dari ikon tersebut.',
    denied: 'Izin notifikasi diblokir. Izinkan lewat pengaturan situs di browser.',
};

/**
 * Tombol aktif/nonaktif notifikasi perangkat (Web Push) + kirim tes.
 */
export function PushToggle() {
    const { vapidPublicKey } = usePage<SharedPageProps>().props;
    const [state, setState] = useState<PushState | null>(null);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        void getPushState().then(setState);
    }, []);

    if (!vapidPublicKey || state === null) {
        return null;
    }

    async function run(task: () => Promise<PushState | void>, ok?: string) {
        setBusy(true);

        try {
            const next = await task();

            if (next) {
                setState(next);
            }

            if (ok) {
                toast(ok, 'success');
            }
        } catch (error) {
            toast(
                error instanceof Error ? error.message : 'Terjadi kesalahan.',
                'error',
            );
        } finally {
            setBusy(false);
        }
    }

    const hint = hints[state];

    return (
        <div className="space-y-1.5 px-2 pt-1 pb-2">
            <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700">
                    Notifikasi perangkat
                </span>
                {(state === 'on' || state === 'off') && (
                    <button
                        type="button"
                        role="switch"
                        aria-checked={state === 'on'}
                        disabled={busy}
                        onClick={() =>
                            state === 'on'
                                ? run(
                                      disablePush,
                                      'Notifikasi perangkat dimatikan.',
                                  )
                                : run(async () => {
                                      const next =
                                          await enablePush(vapidPublicKey);

                                      if (next === 'on') {
                                          toast(
                                              'Notifikasi perangkat aktif.',
                                              'success',
                                          );
                                      }

                                      return next;
                                  })
                        }
                        className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-50 ${
                            state === 'on' ? 'bg-blue-700' : 'bg-slate-300'
                        }`}
                    >
                        <span
                            className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition ${
                                state === 'on' ? 'translate-x-5' : ''
                            }`}
                        />
                    </button>
                )}
            </div>
            {hint && <p className="text-[11px] text-slate-500">{hint}</p>}
            {state === 'on' && (
                <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                        run(
                            sendTestPush,
                            'Tes terkirim. Notifikasi akan muncul sebentar lagi.',
                        )
                    }
                    className="text-[11px] font-semibold text-blue-700 hover:underline disabled:opacity-50"
                >
                    Kirim notifikasi tes
                </button>
            )}
        </div>
    );
}
