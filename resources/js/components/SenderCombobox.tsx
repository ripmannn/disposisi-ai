import { useMemo, useRef, useState } from 'react';
import { findClosestSender } from '@/lib/senderMatch';

export type SenderOption = {
    id: number;
    code: string;
    name: string;
};

/**
 * Searchable single-select for the sender field. Picking an option reports both
 * the written name and the division abbreviation (which the sheet prints).
 * Free text is allowed for senders not (yet) in the master list; on blur the
 * typed value is matched against the master and the closest entry is selected.
 */
export function SenderCombobox({
    senders,
    value,
    code,
    onChange,
    placeholder = 'Cari singkatan atau nama divisi...',
    className,
}: {
    senders: SenderOption[];
    value: string;
    code: string;
    onChange: (name: string, code: string) => void;
    placeholder?: string;
    className?: string;
}) {
    const [query, setQuery] = useState('');
    const [open, setOpen] = useState(false);
    const pickingRef = useRef(false);

    const filtered = useMemo(() => {
        const needle = query.trim().toLowerCase();

        if (needle === '') {
            return senders;
        }

        return senders.filter((sender) =>
            `${sender.code} ${sender.name}`.toLowerCase().includes(needle),
        );
    }, [senders, query]);

    const matched = senders.find((sender) => sender.code === code);

    function resolveClosest() {
        // Let a click on the dropdown win over the blur match.
        if (pickingRef.current) {
            pickingRef.current = false;

            return;
        }

        const closest = findClosestSender(senders, value);

        if (closest && closest.code !== code) {
            onChange(closest.name, closest.code);
        }
    }

    return (
        <div className="relative">
            <input
                type="text"
                autoComplete="off"
                value={value}
                placeholder={placeholder}
                onFocus={() => setOpen(true)}
                onBlur={() => {
                    window.setTimeout(() => setOpen(false), 150);
                    resolveClosest();
                }}
                onChange={(e) => {
                    setQuery(e.target.value);
                    setOpen(true);
                    // Typing freely clears any picked abbreviation.
                    onChange(e.target.value, '');
                }}
                className={className}
            />

           

            {open && (
                <div className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
                    {filtered.length === 0 && (
                        <p className="px-3 py-2 text-xs text-slate-500">
                            Tidak ada pengirim cocok. Kamu bisa isi manual.
                        </p>
                    )}
                    {filtered.map((sender) => (
                        <button
                            key={sender.id}
                            type="button"
                            onMouseDown={(e) => {
                                e.preventDefault();
                                pickingRef.current = true;
                                onChange(sender.name, sender.code);
                                setQuery('');
                                setOpen(false);
                            }}
                            className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-slate-50"
                        >
                            <span className="font-mono text-xs font-semibold text-blue-800">
                                {sender.code}
                            </span>
                            <span className="min-w-0 flex-1 truncate text-slate-700">
                                {sender.name}
                            </span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
