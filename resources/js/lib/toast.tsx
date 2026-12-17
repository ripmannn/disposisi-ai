import { CircleCheck, CircleX, Info, X } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { cn } from '@/lib/utils';

export type ToastTone = 'success' | 'error' | 'info';

type ToastItem = {
    id: number;
    message: string;
    tone: ToastTone;
};

let toasts: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function emit(): void {
    listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
    };
}

function getSnapshot(): ToastItem[] {
    return toasts;
}

export function dismissToast(id: number): void {
    toasts = toasts.filter((item) => item.id !== id);
    emit();
}

/**
 * Tampilkan toast. `duration` 0 = tidak auto-tutup.
 */
export function toast(
    message: string,
    tone: ToastTone = 'info',
    duration = 4000,
): number {
    const id = nextId++;
    toasts = [...toasts, { id, message, tone }];
    emit();

    if (duration > 0) {
        window.setTimeout(() => dismissToast(id), duration);
    }

    return id;
}

const toneStyle: Record<
    ToastTone,
    { border: string; icon: string; Icon: typeof Info }
> = {
    success: {
        border: 'border-emerald-200',
        icon: 'text-emerald-600',
        Icon: CircleCheck,
    },
    error: { border: 'border-rose-200', icon: 'text-rose-600', Icon: CircleX },
    info: { border: 'border-slate-200', icon: 'text-blue-600', Icon: Info },
};

/** Wadah toast, dirender sekali di AppLayout. */
export function ToastHost() {
    const items = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

    return (
        <div className="pointer-events-none fixed top-4 right-4 z-[100] flex w-[min(92vw,22rem)] flex-col gap-2 print:hidden">
            {items.map((item) => {
                const { border, icon, Icon } = toneStyle[item.tone];

                return (
                    <div
                        key={item.id}
                        role="status"
                        className={cn(
                            'pointer-events-auto flex items-start gap-3 rounded-xl border bg-white px-4 py-3 shadow-lg',
                            border,
                        )}
                    >
                        <Icon
                            className={cn('mt-0.5 h-4.5 w-4.5 shrink-0', icon)}
                        />
                        <p className="min-w-0 flex-1 text-sm font-medium text-slate-800">
                            {item.message}
                        </p>
                        <button
                            type="button"
                            onClick={() => dismissToast(item.id)}
                            aria-label="Tutup notifikasi"
                            className="shrink-0 rounded-md p-0.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                        >
                            <X className="h-3.5 w-3.5" />
                        </button>
                    </div>
                );
            })}
        </div>
    );
}
