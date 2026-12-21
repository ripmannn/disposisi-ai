import { router } from '@inertiajs/react';
import { CircleExclamationPoint } from 'lucide-react';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { ConfirmModal } from '@/components/ConfirmModal';

type ConfirmOptions = {
    title: string;
    description: string;
    confirmLabel?: string;
    tone?: 'danger' | 'primary';
};

type State = { options: ConfirmOptions | null };

let state: State = { options: null };
let resolver: ((ok: boolean) => void) | null = null;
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

function getSnapshot(): State {
    return state;
}

/** Tampilkan dialog konfirmasi global; resolve true bila dikonfirmasi. */
export function confirmDialog(options: ConfirmOptions): Promise<boolean> {
    if (resolver) {
        const previous = resolver;
        resolver = null;
        previous(false);
    }

    return new Promise<boolean>((resolve) => {
        resolver = resolve;
        state = { options };
        emit();
    });
}

function resolveConfirm(ok: boolean): void {
    const current = resolver;
    resolver = null;
    state = { options: null };
    emit();
    current?.(ok);
}

/** Wadah dialog konfirmasi global, dirender sekali di AppLayout. */
export function ConfirmHost() {
    const snap = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
    const options = snap.options;

    if (!options) {
        return null;
    }

    return (
        <ConfirmModal
            open
            tone={options.tone ?? 'primary'}
            title={options.title}
            description={options.description}
            confirmLabel={options.confirmLabel ?? 'Ya, Lanjutkan'}
            icon={<CircleExclamationPoint className="h-5 w-5" />}
            onConfirm={() => resolveConfirm(true)}
            onClose={() => resolveConfirm(false)}
        />
    );
}

/**
 * Cegah meninggalkan halaman lewat navigasi (link/back) atau menutup tab saat
 * formulir masih punya perubahan yang belum disimpan. Submit formulir
 * (POST/PUT/PATCH/DELETE) tetap diizinkan.
 */
export function UnsavedGuard({ dirty }: { dirty: boolean }) {
    const dirtyRef = useRef(dirty);
    const bypassRef = useRef(false);
    dirtyRef.current = dirty;

    useEffect(() => {
        function onBeforeUnload(event: BeforeUnloadEvent) {
            if (dirtyRef.current && !bypassRef.current) {
                event.preventDefault();
                event.returnValue = '';
            }
        }

        window.addEventListener('beforeunload', onBeforeUnload);

        const unsubscribe = router.on('before', (event) => {
            if (bypassRef.current) {
                bypassRef.current = false;

                return;
            }

            const visit = event.detail.visit;
            const method = (visit.method ?? 'get').toLowerCase();
            if (visit.prefetch || method !== 'get' || !dirtyRef.current) {
                return;
            }

            // Abaikan reload halaman yang sama (mis. polling / refresh parsial).
            const target = new URL(visit.url, window.location.origin);
            if (target.pathname === window.location.pathname) {
                return;
            }

            void confirmDialog({
                title: 'Perubahan Belum Disimpan',
                description:
                    'Ada perubahan pada formulir yang belum disimpan. Tinggalkan halaman ini dan buang perubahan?',
                confirmLabel: 'Ya, Tinggalkan',
                tone: 'danger',
            }).then((confirmed) => {
                if (!confirmed) {
                    return;
                }

                bypassRef.current = true;
                router.visit(visit.url);
            });

            return false;
        });

        return () => {
            window.removeEventListener('beforeunload', onBeforeUnload);
            unsubscribe();
        };
    }, []);

    return null;
}
