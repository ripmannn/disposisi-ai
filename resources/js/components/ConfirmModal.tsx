import { useEffect } from 'react';
import type { ReactNode } from 'react';

export function ConfirmModal({
    open,
    title,
    itemName,
    description,
    confirmLabel,
    processingLabel = 'Memproses...',
    processing = false,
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
                className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-start gap-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600 ring-1 ring-rose-200">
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
                            <p className="mt-2 rounded-xl border border-rose-100 bg-rose-50/70 px-3 py-2 text-xs font-semibold text-rose-800">
                                {itemName}
                            </p>
                        )}
                    </div>
                </div>

                <div className="mt-6 flex justify-end gap-2">
                    <button
                        type="button"
                        disabled={processing}
                        onClick={onClose}
                        className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                        Batal
                    </button>
                    <button
                        type="button"
                        disabled={processing}
                        onClick={onConfirm}
                        className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-rose-700 disabled:opacity-60"
                    >
                        {processing ? processingLabel : confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}
