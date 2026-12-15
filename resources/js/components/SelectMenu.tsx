import { Check, ChevronDown } from 'lucide-react';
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
}: {
    value: string;
    options: SelectMenuOption[];
    onChange: (value: string) => void;
    placeholder?: string;
    className?: string;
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

    return (
        <div ref={ref} className={cn('relative', className)}>
            <button
                type="button"
                onClick={() => setOpen((prev) => !prev)}
                aria-haspopup="listbox"
                aria-expanded={open}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-left text-sm transition outline-none hover:bg-slate-50 focus:ring-2 focus:ring-blue-400/60"
            >
                <span
                    className={cn(
                        'truncate',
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
                />
            </button>

            {open && (
                <div className="absolute z-30 mt-1 max-h-64 w-full overflow-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                    <OptionRow
                        label={placeholder}
                        active={value === ''}
                        onClick={() => {
                            onChange('');
                            setOpen(false);
                        }}
                    />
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
                'flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50',
                active ? 'font-semibold text-blue-700' : 'text-slate-700',
            )}
        >
            <span className="truncate" title={label}>
                {label}
            </span>
            {active && <Check className="h-4 w-4 shrink-0" />}
        </button>
    );
}
