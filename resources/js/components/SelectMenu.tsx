import { Check, ChevronDown, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

export type SelectMenuOption = {
    value: string;
    label: string;
};

/**
 * Dropdown tunggal kustom (bukan <select> native) supaya popup tidak melebar
 * mengikuti opsi terpanjang. Lebar mengikuti trigger, daftar bisa di-scroll.
 */
export function SelectMenu({
    value,
    options,
    onChange,
    placeholder = 'Pilih...',
    className,
    wrapSelected = false,
    showPlaceholder = true,
    clearable = true,
}: {
    value: string;
    options: SelectMenuOption[];
    onChange: (value: string) => void;
    placeholder?: string;
    className?: string;
    wrapSelected?: boolean;
    showPlaceholder?: boolean;
    clearable?: boolean;
}) {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) {
            return;
        }

        function onPointerDown(event: MouseEvent) {
            if (ref.current && !ref.current.contains(event.target as Node)) {
                setOpen(false);
            }
        }

        function onKeyDown(event: KeyboardEvent) {
            if (event.key === 'Escape') {
                setOpen(false);
            }
        }

        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);

        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [open]);

    const current = options.find((option) => option.value === value);
    const hasEmptyOption = options.some((option) => option.value === '');

    return (
        <div ref={ref} className={cn('relative max-w-full min-w-0', className)}>
            <div className="flex w-full min-w-0 items-center rounded-xl border border-slate-300 bg-white transition outline-none focus-within:ring-2 focus-within:ring-blue-400/60 hover:bg-slate-50">
                <button
                    type="button"
                    onClick={() => setOpen((prev) => !prev)}
                    aria-haspopup="listbox"
                    aria-expanded={open}
                    className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 bg-transparent px-3 py-2 text-left text-sm outline-none sm:min-h-10"
                >
                    <span
                        className={cn(
                            'min-w-0 flex-1',
                            wrapSelected
                                ? 'line-clamp-2 leading-snug break-words'
                                : 'truncate',
                            current ? 'text-slate-700' : 'text-slate-400',
                        )}
                        title={current?.label}
                    >
                        {current ? current.label : placeholder}
                    </span>
                    <ChevronDown
                        className={cn(
                            'h-4 w-4 shrink-0 text-slate-400 transition',
                            open && 'rotate-180',
                        )}
                        aria-hidden="true"
                    />
                </button>
                {clearable && value !== '' && (
                    <button
                        type="button"
                        onClick={() => onChange('')}
                        aria-label="Hapus pilihan"
                        title="Hapus pilihan"
                        className="mr-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-200 hover:text-slate-700 sm:h-8 sm:w-8"
                    >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                )}
            </div>

            {open && (
                <div className="absolute right-0 left-0 z-30 mt-1 max-h-64 w-full max-w-full overflow-x-hidden overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                    {showPlaceholder && !hasEmptyOption && (
                        <OptionRow
                            label={placeholder}
                            active={value === ''}
                            onClick={() => {
                                onChange('');
                                setOpen(false);
                            }}
                        />
                    )}
                    {options.map((option) => (
                        <OptionRow
                            key={option.value}
                            label={option.label}
                            active={option.value === value}
                            onClick={() => {
                                onChange(option.value);
                                setOpen(false);
                            }}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

function OptionRow({
    label,
    active,
    onClick,
}: {
    label: string;
    active: boolean;
    onClick: () => void;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={cn(
                'flex min-h-11 w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50 sm:min-h-10',
                active ? 'font-semibold text-blue-700' : 'text-slate-700',
            )}
        >
            <span className="line-clamp-2 break-words" title={label}>
                {label}
            </span>
            {active && <Check className="h-4 w-4 shrink-0" />}
        </button>
    );
}
