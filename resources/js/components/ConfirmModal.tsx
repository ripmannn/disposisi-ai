import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function ConfirmModal({
    open,
    title,
    itemName,
    description,
    confirmLabel,
    processingLabel = 'Memproses...',
    processing = false,
    tone = 'danger',
    icon,
    onConfirm,
    onClose,
}: {
    open: boolean;
    title: string;
    itemName?: string | null;
    description: string;
    confirmLabel: string;
    processingLabel?: string;
    processing?: boolean;
    tone?: 'danger' | 'primary';
    icon: ReactNode;
    onConfirm: () => void;
    onClose: () => void;
}) {
    useEffect(() => {
        if (!open) {
            return;
        }

        function handleKeyDown(e: KeyboardEvent) {
            if (e.key === 'Escape' && !processing) {
                onClose();
            }
        }

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [open, processing, onClose]);

    if (!open) {
        return null;
    }

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-modal-title"
            onClick={() => {
                if (!processing) {
                    onClose();
                }
            }}
        >
            <div
                className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-start gap-4">
                    <div
                        className={cn(
                            'flex h-11 w-11 shrink-0 items-center justify-center rounded-full ring-1',
                            tone === 'danger'
                                ? 'bg-rose-50 text-rose-600 ring-rose-200'
                                : 'bg-blue-50 text-blue-600 ring-blue-200',
                        )}
                    >
                        {icon}
                    </div>
                    <div className="min-w-0 flex-1">
                        <h3
                            id="confirm-modal-title"
                            className="text-base font-bold text-slate-900"
                        >
                            {title}
                        </h3>
                        <p className="mt-1.5 text-sm text-slate-600">
                            {description}
                        </p>
                        {itemName && (
                            <p
                                className={cn(
                                    'mt-2 rounded-xl border px-3 py-2 text-xs font-semibold',
                                    tone === 'danger'
                                        ? 'border-rose-100 bg-rose-50/70 text-rose-800'
                                        : 'border-blue-100 bg-blue-50/70 text-blue-800',
                                )}
                            >
                                {itemName}
                            </p>
                        )}
                    </div>
                </div>

                <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <button
                        type="button"
                        disabled={processing}
                        onClick={onClose}
                        className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 sm:min-h-10 sm:w-auto"
                    >
                        Batal
                    </button>
                    <button
                        type="button"
                        disabled={processing}
                        onClick={onConfirm}
                        className={cn(
                            'min-h-11 w-full rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-xs disabled:opacity-60 sm:min-h-10 sm:w-auto',
                            tone === 'danger'
                                ? 'bg-rose-600 hover:bg-rose-700'
                                : 'bg-blue-700 hover:bg-blue-800',
                        )}
                    >
                        {processing ? processingLabel : confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}
