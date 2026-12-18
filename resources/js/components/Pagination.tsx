import { Link, router, usePage } from '@inertiajs/react';
import { SelectMenu } from '@/components/SelectMenu';
import { formatNumber } from '@/lib/format';
import type { PaginationLink } from '@/types';

const PER_PAGE_OPTIONS = [15, 25, 50, 100];
const DEFAULT_PER_PAGE = PER_PAGE_OPTIONS[0];

export function Pagination({
    links,
    from,
    to,
    total,
}: {
    links: PaginationLink[];
    from: number | null;
    to: number | null;
    total: number;
}) {
    const { url } = usePage();
    const query = url.includes('?') ? url.slice(url.indexOf('?') + 1) : '';
    const perPage =
        Number(new URLSearchParams(query).get('per_page')) || DEFAULT_PER_PAGE;

    function changePerPage(value: string) {
        const [path] = url.split('?');
        const params = new URLSearchParams(query);
        params.set('per_page', value);
        params.delete('page');
        router.get(
            `${path}?${params.toString()}`,
            {},
            { preserveState: true, preserveScroll: true },
        );
    }

    if (links.length <= 3) {
        return null;
    }

    return (
        <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3 sm:flex-row">
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
                <p className="text-xs text-slate-600">
                    Menampilkan{' '}
                    <span className="font-medium text-slate-900">
                        {formatNumber(from ?? 0)}
                    </span>
                    –
                    <span className="font-medium text-slate-900">
                        {formatNumber(to ?? 0)}
                    </span>{' '}
                    dari{' '}
                    <span className="font-medium text-slate-900">
                        {formatNumber(total)}
                    </span>{' '}
                    data
                </p>
                <label className="flex items-center gap-1.5 text-xs text-slate-600">
                    <span>Tampilkan</span>
                    <SelectMenu
                        value={String(perPage)}
                        onChange={changePerPage}
                        showPlaceholder={false}
                        clearable={false}
                        className="w-20"
                        options={PER_PAGE_OPTIONS.map((n) => ({
                            value: String(n),
                            label: String(n),
                        }))}
                    />
                    <span>/ halaman</span>
                </label>
            </div>
            <nav
                aria-label="Navigasi halaman"
                className="flex flex-wrap items-center justify-center gap-1.5"
            >
                {links.map((link, index) => {
                    const label = link.label
                        .replace('&laquo; Previous', 'Sebelumnya')
                        .replace('Next &raquo;', 'Berikutnya')
                        .replace('&laquo;', '«')
                        .replace('&raquo;', '»');

                    if (!link.url) {
                        return (
                            <span
                                key={`${index}-${label}`}
                                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-400 sm:min-h-9 sm:min-w-9 sm:px-2.5 sm:py-1"
                            >
                                {label}
                            </span>
                        );
                    }

                    return (
                        <Link
                            key={`${index}-${label}`}
                            href={link.url}
                            preserveScroll
                            aria-current={link.active ? 'page' : undefined}
                            className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border px-3 py-1.5 text-xs font-medium transition sm:min-h-9 sm:min-w-9 sm:px-2.5 sm:py-1 ${
                                link.active
                                    ? 'border-blue-600 bg-blue-600 text-white'
                                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                        >
                            {label}
                        </Link>
                    );
                })}
            </nav>
        </div>
    );
}
