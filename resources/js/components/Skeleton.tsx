import { cn } from '@/lib/utils';

/** Blok abu-abu berdenyut sebagai placeholder konten yang sedang dimuat. */
export function Skeleton({ className }: { className?: string }) {
    return (
        <div
            aria-hidden="true"
            className={cn(
                'animate-pulse rounded-lg bg-slate-200/70',
                className,
            )}
        />
    );
}

/** Indikator kecil "Memuat..." untuk daftar yang sedang difilter/dimuat ulang. */
export function LoadingIndicator({
    show,
    label = 'Memuat...',
}: {
    show: boolean;
    label?: string;
}) {
    return (
        <span
            role="status"
            aria-live="polite"
            className={cn(
                'inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 transition-opacity',
                show ? 'opacity-100' : 'pointer-events-none opacity-0',
            )}
        >
            <span
                aria-hidden="true"
                className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-blue-200 border-t-blue-700"
            />
            {show ? label : ''}
        </span>
    );
}

/** Placeholder untuk kartu berisi daftar baris (judul + beberapa baris). */
export function SkeletonListCard({
    rows = 4,
    className,
}: {
    rows?: number;
    className?: string;
}) {
    return (
        <div
            role="status"
            aria-label="Memuat..."
            className={cn(
                'rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5',
                className,
            )}
        >
            <div className="mb-4 flex items-center justify-between">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-16" />
            </div>
            <div className="space-y-4">
                {Array.from({ length: rows }, (_, i) => (
                    <div key={i} className="flex items-center gap-3">
                        <div className="flex-1 space-y-2">
                            <Skeleton className="h-3.5 w-3/4" />
                            <Skeleton className="h-3 w-1/2" />
                        </div>
                        <Skeleton className="h-5 w-20 rounded-full" />
                    </div>
                ))}
            </div>
        </div>
    );
}

/** Placeholder grafik batang. */
export function SkeletonChart({ className }: { className?: string }) {
    const heights = ['h-16', 'h-24', 'h-20', 'h-32', 'h-28', 'h-36'];

    return (
        <div
            role="status"
            aria-label="Memuat grafik..."
            className={cn(
                'rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5',
                className,
            )}
        >
            <Skeleton className="mb-2 h-4 w-64 max-w-full" />
            <Skeleton className="mb-6 h-3 w-40" />
            <div className="grid h-40 grid-cols-6 items-end gap-3">
                {heights.map((h, i) => (
                    <div
                        key={i}
                        className="flex items-end justify-center gap-1.5"
                    >
                        <Skeleton
                            className={cn('w-5 rounded-b-none sm:w-7', h)}
                        />
                        <Skeleton className="h-10 w-5 rounded-b-none sm:w-7" />
                    </div>
                ))}
            </div>
        </div>
    );
}
