import { Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Kolom pencarian daftar yang seragam (ikon, tombol hapus, Enter = cari).
 * Pasangkan dengan `useDebouncedSearch`.
 */
export function SearchInput({
    value,
    onChange,
    onSubmit,
    onClear,
    placeholder = 'Cari...',
    className,
}: {
    value: string;
    onChange: (value: string) => void;
    onSubmit?: () => void;
    onClear?: () => void;
    placeholder?: string;
    className?: string;
}) {
    return (
        <div className={cn('relative min-w-0', className)}>
            <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
            />
            <input
                type="search"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        onSubmit?.();
                    }
                }}
                placeholder={placeholder}
                aria-label={placeholder}
                className="min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white py-2 pr-10 pl-9 text-sm sm:min-h-10 [&::-webkit-search-cancel-button]:hidden"
            />
            {value !== '' && onClear && (
                <button
                    type="button"
                    onClick={onClear}
                    aria-label="Hapus pencarian"
                    className="absolute top-1/2 right-1 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                    <X className="h-4 w-4" aria-hidden="true" />
                </button>
            )}
        </div>
    );
}
