import { router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { perPageQuery } from '@/lib/pagination';

/**
 * Pencarian daftar yang seragam: hasil diperbarui otomatis saat mengetik
 * (debounce), Enter langsung mencari, dan filter lain ikut dikirim lewat
 * `extra`. Riwayat browser tidak ditumpuk tiap ketikan (`replace`).
 */
export function useDebouncedSearch(
    url: string,
    initial: string,
    extra: () => Record<
        string,
        string | number | boolean | undefined
    > = () => ({}),
    delay = 400,
) {
    const [search, setSearch] = useState(initial);
    const timer = useRef<number | null>(null);

    function clearTimer() {
        if (timer.current !== null) {
            window.clearTimeout(timer.current);
            timer.current = null;
        }
    }

    function visit(value: string) {
        clearTimer();
        router.get(
            url,
            { ...extra(), search: value, ...perPageQuery() },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    }

    function onSearchChange(value: string) {
        setSearch(value);
        clearTimer();
        timer.current = window.setTimeout(() => visit(value), delay);
    }

    useEffect(() => clearTimer, []);

    return {
        search,
        setSearch,
        onSearchChange,
        /** Cari sekarang (Enter / tombol Terapkan) dengan nilai saat ini. */
        submitSearch: () => visit(search),
        /** Kosongkan kata kunci dan muat ulang daftar. */
        clearSearch: () => {
            setSearch('');
            visit('');
        },
    };
}
