import { Link } from '@inertiajs/react';
import { formatNumber } from '@/lib/format';
import type { PaginationLink } from '@/types';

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
    if (links.length <= 3) {
        return null;
    }

    return (
        <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3 sm:flex-row">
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
