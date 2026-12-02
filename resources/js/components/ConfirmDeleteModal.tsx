import { ConfirmModal } from '@/components/ConfirmModal';

export function ConfirmDeleteModal({
    open,
    title = 'Konfirmasi Hapus Data',
    itemName,
    description = 'Apakah Anda yakin ingin menghapus data ini? Pastikan data tidak lagi diperlukan.',
    confirmLabel = 'Ya, Hapus',
    processing = false,
    onConfirm,
    onClose,
}: {
    open: boolean;
    title?: string;
    itemName?: string | null;
    description?: string;
    confirmLabel?: string;
    processing?: boolean;
    onConfirm: () => void;
    onClose: () => void;
}) {
    return (
        <ConfirmModal
            open={open}
            title={title}
            itemName={itemName}
            description={description}
            confirmLabel={confirmLabel}
            processingLabel="Menghapus..."
            processing={processing}
            onConfirm={onConfirm}
            onClose={onClose}
            icon={
                <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-5 w-5"
                >
                    <path d="M3 6h18" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                    <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    <line x1="10" y1="11" x2="10" y2="17" />
                    <line x1="14" y1="11" x2="14" y2="17" />
                </svg>
            }
        />
    );
}
