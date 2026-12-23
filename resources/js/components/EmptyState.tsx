import { Link } from '@inertiajs/react';
import { Inbox, SearchX } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type EmptyAction =
    | { label: string; href: string; onClick?: never }
    | { label: string; onClick: () => void; href?: never };

/**
 * Tampilan "kosong" yang seragam. Pakai `filtered` bila daftar kosong karena
 * filter/pencarian (bukan karena memang belum ada data), supaya pengguna
 * tahu harus mereset filter, bukan membuat data baru.
 */
export function EmptyState({
    title,
    description,
    icon,
    action,
    filtered = false,
    onResetFilters,
    compact = false,
    className,
}: {
    title?: string;
    description?: ReactNode;
    icon?: ReactNode;
    action?: EmptyAction;
    filtered?: boolean;
    onResetFilters?: () => void;
    compact?: boolean;
    className?: string;
}) {
    const Icon = filtered ? SearchX : Inbox;
    const heading =
        title ??
        (filtered ? 'Tidak ada hasil untuk filter ini' : 'Belum ada data');
    const body =
        description ??
        (filtered
            ? 'Coba ubah kata kunci atau reset filter untuk melihat semua data.'
            : null);

    const buttonClass =
        'inline-flex min-h-11 items-center justify-center rounded-xl px-4 py-2 text-xs font-semibold transition sm:min-h-9';

    return (
        <div
            className={cn(
                'flex flex-col items-center text-center',
                compact ? 'gap-1.5 px-4 py-5' : 'gap-2 px-6 py-10',
                className,
            )}
        >
            {!compact && (
                <div className="mb-1 flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
                    {icon ?? <Icon className="h-5 w-5" aria-hidden="true" />}
                </div>
            )}
            <p
                className={cn(
                    'font-semibold text-slate-800',
                    compact ? 'text-xs' : 'text-sm',
                )}
            >
                {heading}
            </p>
            {body && (
                <p className="max-w-sm text-xs leading-relaxed text-slate-500">
                    {body}
                </p>
            )}
            {(action || (filtered && onResetFilters)) && (
                <div className="mt-2 flex flex-wrap justify-center gap-2">
                    {filtered && onResetFilters && (
                        <button
                            type="button"
                            onClick={onResetFilters}
                            className={cn(
                                buttonClass,
                                'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
                            )}
                        >
                            Reset filter
                        </button>
                    )}
                    {action &&
                        (action.href ? (
                            <Link
                                href={action.href}
                                className={cn(
                                    buttonClass,
                                    'bg-blue-700 text-white hover:bg-blue-800',
                                )}
                            >
                                {action.label}
                            </Link>
                        ) : (
                            <button
                                type="button"
                                onClick={action.onClick}
                                className={cn(
                                    buttonClass,
                                    'bg-blue-700 text-white hover:bg-blue-800',
                                )}
                            >
                                {action.label}
                            </button>
                        ))}
                </div>
            )}
        </div>
    );
}
