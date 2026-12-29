import { useEffect, useRef, useState } from 'react';
import { IconCalendar } from '@/components/Icons';
import { cn } from '@/lib/utils';

const WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

const MONTHS = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
];

function pad(value: number): string {
    return String(value).padStart(2, '0');
}

function isoToDisplay(iso: string): string {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    if (!match) {
        return '';
    }

    return `${match[3]}/${match[2]}/${match[1].slice(2)}`;
}

function maskDigits(raw: string): string {
    const digits = raw.replace(/\D/g, '');

    const day = digits.slice(0, 2);
    const month = digits.slice(2, 4);
    // Accept a pasted full year (dd/mm/yyyy) by keeping the last two digits.
    const year = digits.length >= 8 ? digits.slice(6, 8) : digits.slice(4, 6);

    const parts: string[] = [];
    if (day !== '') {
        parts.push(day);
    }
    if (month !== '') {
        parts.push(month);
    }
    if (year !== '') {
        parts.push(year);
    }

    return parts.join('/');
}

function displayToIso(display: string): string {
    const match = /^(\d{2})\/(\d{2})\/(\d{2})$/.exec(display);
    if (!match) {
        return '';
    }

    const day = Number(match[1]);
    const month = Number(match[2]);
    const year = 2000 + Number(match[3]);

    const date = new Date(Date.UTC(year, month - 1, day));
    if (
        date.getUTCFullYear() !== year ||
        date.getUTCMonth() !== month - 1 ||
        date.getUTCDate() !== day
    ) {
        return '';
    }

    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function parseIso(
    iso: string,
): { year: number; month: number; day: number } | null {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    if (!match) {
        return null;
    }

    return {
        year: Number(match[1]),
        month: Number(match[2]) - 1,
        day: Number(match[3]),
    };
}

function daysInMonth(year: number, month: number): number {
    return new Date(year, month + 1, 0).getDate();
}

/**
 * Date input that displays and accepts the Indonesian day-first format
 * `dd/mm/yy` while the form keeps the ISO `YYYY-MM-DD` value. A calendar
 * popover lets the user pick a date; typing is still supported.
 */
export function DateField({
    value,
    onChange,
    required,
    className,
    containerClassName,
    placeholder = 'dd/mm/yy',
    ariaLabel,
}: {
    value: string;
    onChange: (iso: string) => void;
    required?: boolean;
    className?: string;
    /** Class untuk pembungkus (mis. `w-full min-w-0` di dalam flex). */
    containerClassName?: string;
    placeholder?: string;
    ariaLabel?: string;
}) {
    const containerRef = useRef<HTMLDivElement>(null);
    const lastValue = useRef(value);

    const today = new Date();
    const initial = parseIso(value) ?? {
        year: today.getFullYear(),
        month: today.getMonth(),
        day: today.getDate(),
    };

    const [display, setDisplay] = useState(() => isoToDisplay(value));
    const [open, setOpen] = useState(false);
    const [view, setView] = useState({
        year: initial.year,
        month: initial.month,
    });

    useEffect(() => {
        if (value === lastValue.current) {
            return;
        }

        lastValue.current = value;
        setDisplay(isoToDisplay(value));

        const parsed = parseIso(value);
        if (parsed) {
            setView({ year: parsed.year, month: parsed.month });
        }
    }, [value]);

    useEffect(() => {
        if (!open) {
            return;
        }

        function handlePointer(event: MouseEvent) {
            if (
                containerRef.current &&
                !containerRef.current.contains(event.target as Node)
            ) {
                setOpen(false);
            }
        }

        function handleKey(event: KeyboardEvent) {
            if (event.key === 'Escape') {
                setOpen(false);
            }
        }

        document.addEventListener('mousedown', handlePointer);
        document.addEventListener('keydown', handleKey);

        return () => {
            document.removeEventListener('mousedown', handlePointer);
            document.removeEventListener('keydown', handleKey);
        };
    }, [open]);

    function applyIso(iso: string) {
        lastValue.current = iso;
        setDisplay(isoToDisplay(iso));
        onChange(iso);
    }

    function handleTyping(raw: string) {
        const masked = maskDigits(raw);
        setDisplay(masked);

        const iso = displayToIso(masked);
        lastValue.current = iso;
        onChange(iso);
    }

    function openPicker() {
        const parsed = parseIso(value) ?? parseIso(displayToIso(display));
        if (parsed) {
            setView({ year: parsed.year, month: parsed.month });
        }

        setOpen((current) => !current);
    }

    function shiftMonth(delta: number) {
        setView((current) => {
            const next = new Date(current.year, current.month + delta, 1);

            return { year: next.getFullYear(), month: next.getMonth() };
        });
    }

    function selectDay(day: number) {
        applyIso(`${view.year}-${pad(view.month + 1)}-${pad(day)}`);
        setOpen(false);
    }

    const selected = parseIso(value);
    const todayIso = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
    const firstWeekday = new Date(view.year, view.month, 1).getDay();
    const totalDays = daysInMonth(view.year, view.month);
    const cells: (number | null)[] = [
        ...Array.from({ length: firstWeekday }, () => null),
        ...Array.from({ length: totalDays }, (_, index) => index + 1),
    ];

    return (
        <div ref={containerRef} className={cn('relative', containerClassName)}>
            <input
                type="text"
                aria-label={ariaLabel}
                inputMode="numeric"
                autoComplete="off"
                required={required}
                placeholder={placeholder}
                value={display}
                onChange={(e) => handleTyping(e.target.value)}
                onClick={() => setOpen(true)}
                style={{ paddingRight: '2.75rem' }}
                className={cn('min-h-11 sm:min-h-10', className)}
            />

            <button
                type="button"
                onClick={openPicker}
                aria-label="Buka kalender"
                aria-expanded={open}
                className="absolute top-1/2 right-1 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700"
            >
                <IconCalendar className="h-4 w-4" aria-hidden="true" />
            </button>

            {open && (
                <div className="absolute left-0 z-30 mt-1 w-[min(18rem,calc(100vw-2.5rem))] rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
                    <div className="mb-2 flex items-center justify-between">
                        <button
                            type="button"
                            onClick={() => shiftMonth(-1)}
                            aria-label="Bulan sebelumnya"
                            className="flex h-10 w-10 items-center justify-center rounded-lg text-lg leading-none text-slate-600 hover:bg-slate-100 sm:h-8 sm:w-8"
                        >
                            ‹
                        </button>
                        <span className="text-sm font-semibold text-slate-700">
                            {MONTHS[view.month]} {view.year}
                        </span>
                        <button
                            type="button"
                            onClick={() => shiftMonth(1)}
                            aria-label="Bulan berikutnya"
                            className="flex h-10 w-10 items-center justify-center rounded-lg text-lg leading-none text-slate-600 hover:bg-slate-100 sm:h-8 sm:w-8"
                        >
                            ›
                        </button>
                    </div>

                    <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-slate-500">
                        {WEEKDAYS.map((weekday) => (
                            <span key={weekday} className="py-1">
                                {weekday}
                            </span>
                        ))}
                    </div>

                    <div className="grid grid-cols-7 gap-1">
                        {cells.map((day, index) => {
                            if (day === null) {
                                return <span key={`blank-${index}`} />;
                            }

                            const iso = `${view.year}-${pad(view.month + 1)}-${pad(day)}`;
                            const isSelected =
                                selected !== null &&
                                selected.year === view.year &&
                                selected.month === view.month &&
                                selected.day === day;
                            const isToday = iso === todayIso;

                            return (
                                <button
                                    key={iso}
                                    type="button"
                                    onClick={() => selectDay(day)}
                                    className={cn(
                                        'flex h-9 w-full items-center justify-center rounded-lg text-xs text-slate-700 hover:bg-blue-50 sm:h-8',
                                        isToday &&
                                            !isSelected &&
                                            'font-semibold text-blue-700',
                                        isSelected &&
                                            'bg-blue-700 font-semibold text-white hover:bg-blue-700',
                                    )}
                                >
                                    {day}
                                </button>
                            );
                        })}
                    </div>

                    <button
                        type="button"
                        onClick={() => {
                            applyIso(todayIso);
                            setOpen(false);
                        }}
                        className="mt-2 min-h-10 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:min-h-8"
                    >
                        Hari ini
                    </button>
                </div>
            )}
        </div>
    );
}
