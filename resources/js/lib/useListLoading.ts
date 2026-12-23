import { router } from '@inertiajs/react';
import { useEffect, useState } from 'react';

/**
 * true selama ada kunjungan Inertia ke `pathname` yang sama (filter,
 * pencarian, pagination). Dipakai untuk meredupkan tabel dan menampilkan
 * indikator "Memuat..." supaya pengguna tahu filternya sedang diproses.
 * Prefetch diabaikan karena tidak mengubah tampilan.
 */
export function useListLoading(pathname: string): boolean {
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const offStart = router.on('start', (event) => {
            const visit = event.detail.visit;
            if (visit.prefetch || visit.method !== 'get') {
                return;
            }
            if (visit.url.pathname === pathname) {
                setLoading(true);
            }
        });
        const offFinish = router.on('finish', () => setLoading(false));

        return () => {
            offStart();
            offFinish();
        };
    }, [pathname]);

    return loading;
}
