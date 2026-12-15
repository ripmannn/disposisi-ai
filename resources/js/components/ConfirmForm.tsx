import { Check } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { ConfirmModal } from '@/components/ConfirmModal';

/**
 * Form yang memunculkan dialog konfirmasi sebelum benar-benar menyimpan.
 * Bungkus <form> pada halaman simpan/create/edit agar setiap penyimpanan
 * dikonfirmasi lebih dulu.
 */
export function ConfirmForm({
    onConfirm,
    title = 'Konfirmasi Simpan',
    description = 'Pastikan data sudah benar. Simpan perubahan ini?',
    confirmLabel = 'Ya, Simpan',
    itemName,
    className,
    children,
}: {
    onConfirm: (event: FormEvent<HTMLFormElement>) => void;
    title?: string;
    description?: string;
    confirmLabel?: string;
    itemName?: string | null;
    className?: string;
    children: ReactNode;
}) {
    const [open, setOpen] = useState(false);

    return (
        <>
            <form
                className={className}
                onSubmit={(event) => {
                    event.preventDefault();
                    setOpen(true);
                }}
            >
                {children}
            </form>

            <ConfirmModal
                open={open}
                tone="primary"
                title={title}
                itemName={itemName ?? null}
                description={description}
                confirmLabel={confirmLabel}
                processingLabel="Menyimpan..."
                icon={<Check className="h-5 w-5" />}
                onConfirm={() => {
                    setOpen(false);
                    onConfirm({
                        preventDefault: () => {},
                    } as unknown as FormEvent<HTMLFormElement>);
                }}
                onClose={() => setOpen(false)}
            />
        </>
    );
}
