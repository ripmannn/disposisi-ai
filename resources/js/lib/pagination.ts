/**
 * Utilitas paginasi: menjaga pilihan "per halaman" tetap terbawa saat filter
 * diterapkan (filter membangun query baru, jadi per_page perlu disertakan).
 */

/** Nilai `per_page` dari URL saat ini (null bila tidak ada/tidak valid). */
export function currentPerPage(): number | null {
    if (typeof window === 'undefined') {
        return null;
    }

    const raw = new URLSearchParams(window.location.search).get('per_page');
    const value = Number(raw);

    return raw && Number.isFinite(value) && value > 0 ? value : null;
}

/** `{ per_page }` siap disebar ke parameter filter (objek kosong bila tidak ada). */
export function perPageQuery(): Record<string, number> {
    const value = currentPerPage();

    return value ? { per_page: value } : {};
}
