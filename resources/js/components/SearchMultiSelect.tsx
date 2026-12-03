import { useMemo, useState } from 'react';
import { cn } from '@/lib/utils';

export type SearchMultiSelectOption = {
    value: number;
    label: string;
    hint?: string;
};

export function SearchMultiSelect({
    options,
    selected,
    onChange,
    placeholder = 'Cari...',
    emptyText = 'Tidak ada pilihan.',
    error,
}: {
    options: SearchMultiSelectOption[];
    selected: number[];
    onChange: (values: number[]) => void;
    placeholder?: string;
    emptyText?: string;
    error?: string;
}) {
    const [query, setQuery] = useState('');

    const optionByValue = useMemo(
        () => new Map(options.map((option) => [option.value, option])),
        [options],
    );

    const filtered = useMemo(() => {
        const needle = query.trim().toLowerCase();
        if (needle === '') {
            return options;
        }

        return options.filter((option) =>
            `${option.label} ${option.hint ?? ''}`
                .toLowerCase()
                .includes(needle),
        );
    }, [options, query]);

    function toggle(value: number) {
        onChange(
            selected.includes(value)
                ? selected.filter((item) => item !== value)
                : [...selected, value],
        );
    }

    return (
        <div className="rounded-xl border border-slate-200 p-3">
            <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={placeholder}
                className="mb-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />

            {selected.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1">
                    {selected.map((value) => {
                        const option = optionByValue.get(value);
                        if (!option) {
                            return null;
                        }

                        return (
                            <span
                                key={value}
                                className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-800"
                            >
                                {option.label}
                                <button
                                    type="button"
                                    onClick={() => toggle(value)}
                                    className="text-blue-500 hover:text-blue-800"
                                    aria-label={`Hapus ${option.label}`}
                                >
                                    ×
                                </button>
                            </span>
                        );
                    })}
                </div>
            )}

            <div className="max-h-56 space-y-1 overflow-y-auto">
                {filtered.map((option) => {
                    const checked = selected.includes(option.value);

                    return (
                        <label
                            key={option.value}
                            className={cn(
                                'flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-xs',
                                checked ? 'bg-blue-50/60' : 'hover:bg-slate-50',
                            )}
                        >
                            <input
                                type="checkbox"
                                className="mt-0.5"
                                checked={checked}
                                onChange={() => toggle(option.value)}
                            />
                            <span>
                                <span className="font-medium text-slate-800">
                                    {option.label}
                                </span>
                                {option.hint && (
                                    <span className="block text-slate-500">
                                        {option.hint}
                                    </span>
                                )}
                            </span>
                        </label>
                    );
                })}

                {filtered.length === 0 && (
                    <p className="px-2 py-3 text-xs text-slate-500">
                        {emptyText}
                    </p>
                )}
            </div>

            {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
        </div>
    );
}
