import type { Disposition, DispositionRecipient } from '@/types';

export type TeamProgress = {
    done: number;
    total: number;
};

/**
 * Progress ACC Ketua Tim dari status tiap penerima. Tahap disposisi hanya
 * agregat ("menunggu" sampai semua ACC); detail siapa yang sudah ACC ada di sini.
 */
export function teamProgress(disposition: Disposition): TeamProgress {
    const recipients = disposition.recipients ?? [];

    return {
        done: recipients.filter((r) => r.status === 'completed').length,
        total: recipients.length,
    };
}

/** Baris penerima milik user yang sedang login, bila ia salah satu Ketua Tim. */
export function myRecipient(
    disposition: Disposition,
    userId: number | undefined,
): DispositionRecipient | undefined {
    if (userId === undefined) {
        return undefined;
    }

    return (disposition.recipients ?? []).find((r) => r.user_id === userId);
}
