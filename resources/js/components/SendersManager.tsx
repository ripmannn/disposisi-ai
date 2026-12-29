import { router, useForm } from '@inertiajs/react';
import { UnsavedGuard } from '@/lib/confirm';
import { Pencil, Trash } from 'lucide-react';
import { ConfirmForm } from '@/components/ConfirmForm';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { EmptyState } from '@/components/EmptyState';
import { ConfirmDeleteModal } from '@/components/ConfirmDeleteModal';
import { Badge } from '@/components/StatusBadge';
import type { Sender } from '@/types';

/**
 * Shared table + form to manage the sender/division master (singkatan + nama
 * divisi). Used both in Master Data → Pengirim and the user-management tabs.
 */
export function SendersManager({
    senders,
    canManage,
    emptyState,
}: {
    senders: Sender[];
    canManage: boolean;
    /** Tampilan saat daftar kosong (mis. versi "hasil filter kosong"). */
    emptyState?: ReactNode;
}) {
    const empty = emptyState ?? (
        <EmptyState
            title="Belum ada divisi pengirim"
            description={
                canManage
                    ? 'Tambahkan singkatan & nama divisi lewat formulir yang tersedia.'
                    : undefined
            }
        />
    );
    const [editing, setEditing] = useState<Sender | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<Sender | null>(null);
    const [deleting, setDeleting] = useState(false);
    const form = useForm({ code: '', name: '', is_active: true });

    function submit(e: React.FormEvent) {
        e.preventDefault();
        if (editing) {
            form.put(`/master/senders/${editing.id}`, {
                onSuccess: () => {
                    setEditing(null);
                    form.reset();
                },
            });

            return;
        }
        form.post('/master/senders', { onSuccess: () => form.reset() });
    }

    return (
        <>
            <UnsavedGuard dirty={form.isDirty} />
            <div className="grid gap-6 lg:grid-cols-3">
                <div className={canManage ? 'lg:col-span-2' : 'lg:col-span-3'}>
                    <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs md:block">
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-slate-200 text-sm">
                                <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Singkatan</th>
                                        <th className="px-4 py-3">
                                            Nama Divisi
                                        </th>
                                        <th className="px-4 py-3">Status</th>
                                        {canManage && (
                                            <th className="px-4 py-3 text-right">
                                                Aksi
                                            </th>
                                        )}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {senders.map((item) => (
                                        <tr key={item.id}>
                                            <td className="px-4 py-3 font-mono font-semibold text-blue-800">
                                                {item.code}
                                            </td>
                                            <td className="px-4 py-3 font-medium text-slate-900">
                                                {item.name}
                                            </td>
                                            <td className="px-4 py-3">
                                                <Badge
                                                    variant={
                                                        item.is_active
                                                            ? 'emerald'
                                                            : 'slate'
                                                    }
                                                >
                                                    {item.is_active
                                                        ? 'Aktif'
                                                        : 'Nonaktif'}
                                                </Badge>
                                            </td>
                                            {canManage && (
                                                <td className="px-4 py-3 text-right whitespace-nowrap">
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setEditing(
                                                                    item,
                                                                );
                                                                form.setData({
                                                                    code: item.code,
                                                                    name: item.name,
                                                                    is_active:
                                                                        item.is_active,
                                                                });
                                                            }}
                                                            title="Ubah"
                                                            aria-label={`Ubah ${item.code}`}
                                                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-800 transition hover:bg-amber-100"
                                                        >
                                                            <Pencil
                                                                className="h-4 w-4"
                                                                aria-hidden="true"
                                                            />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setDeleteTarget(
                                                                    item,
                                                                )
                                                            }
                                                            title="Hapus"
                                                            aria-label={`Hapus ${item.code}`}
                                                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700 transition hover:bg-rose-100"
                                                        >
                                                            <Trash
                                                                className="h-4 w-4"
                                                                aria-hidden="true"
                                                            />
                                                        </button>
                                                    </div>
                                                </td>
                                            )}
                                        </tr>
                                    ))}
                                    {senders.length === 0 && (
                                        <tr>
                                            <td colSpan={canManage ? 4 : 3}>
                                                {empty}
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div className="space-y-3 md:hidden">
                        {senders.map((item) => (
                            <div
                                key={item.id}
                                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono text-sm font-bold text-blue-800">
                                        {item.code}
                                    </span>
                                    <Badge
                                        variant={
                                            item.is_active ? 'emerald' : 'slate'
                                        }
                                    >
                                        {item.is_active ? 'Aktif' : 'Nonaktif'}
                                    </Badge>
                                </div>
                                <p className="mt-1.5 text-sm font-medium text-slate-900">
                                    {item.name}
                                </p>
                                {canManage && (
                                    <div className="mt-3 flex items-center justify-end gap-2">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setEditing(item);
                                                form.setData({
                                                    code: item.code,
                                                    name: item.name,
                                                    is_active: item.is_active,
                                                });
                                            }}
                                            aria-label={`Ubah ${item.code}`}
                                            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-800 transition hover:bg-amber-100"
                                        >
                                            <Pencil
                                                className="h-4 w-4"
                                                aria-hidden="true"
                                            />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setDeleteTarget(item)
                                            }
                                            aria-label={`Hapus ${item.code}`}
                                            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700 transition hover:bg-rose-100"
                                        >
                                            <Trash
                                                className="h-4 w-4"
                                                aria-hidden="true"
                                            />
                                        </button>
                                    </div>
                                )}
                            </div>
                        ))}
                        {senders.length === 0 && (
                            <div className="rounded-2xl border border-slate-200 bg-white shadow-xs">
                                {empty}
                            </div>
                        )}
                    </div>

                    <p className="mt-3 text-xs text-slate-500">
                        <strong>Singkatan</strong> (mis. <code>DTMS</code>)
                        adalah yang dipakai pada kolom <em>Dari</em> di lembar
                        disposisi; <strong>nama divisi</strong> dipakai untuk
                        pencarian di form surat masuk.
                    </p>
                </div>

                {canManage && (
                    <ConfirmForm
                        onConfirm={submit}
                        className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                    >
                        <h2 className="text-base font-semibold text-slate-900">
                            {editing ? 'Ubah Divisi' : 'Tambah Divisi'}
                        </h2>
                        <div>
                            <label className="mb-1 block text-xs font-medium text-slate-600">
                                Singkatan Divisi{' '}
                                <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="text"
                                required
                                value={form.data.code}
                                onChange={(e) =>
                                    form.setData('code', e.target.value)
                                }
                                placeholder="Contoh: DTMS"
                                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm"
                            />
                            {form.errors.code && (
                                <p className="mt-1 text-xs text-rose-600">
                                    {form.errors.code}
                                </p>
                            )}
                        </div>
                        <div>
                            <label className="mb-1 block text-xs font-medium text-slate-600">
                                Nama Divisi{' '}
                                <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="text"
                                required
                                value={form.data.name}
                                onChange={(e) =>
                                    form.setData('name', e.target.value)
                                }
                                placeholder="Contoh: Direktur Metodologi Statistik dan Sains Data"
                                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                            />
                        </div>
                        <label className="flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                checked={form.data.is_active}
                                onChange={(e) =>
                                    form.setData('is_active', e.target.checked)
                                }
                            />
                            Aktif
                        </label>
                        <div className="flex gap-2">
                            <button
                                type="submit"
                                disabled={form.processing}
                                className="min-h-11 flex-1 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 sm:min-h-10"
                            >
                                Simpan
                            </button>
                            {editing && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setEditing(null);
                                        form.reset();
                                    }}
                                    className="min-h-11 rounded-xl border border-slate-300 px-3.5 py-2 text-sm hover:bg-slate-50 sm:min-h-10"
                                >
                                    Batal
                                </button>
                            )}
                        </div>
                    </ConfirmForm>
                )}
            </div>

            <ConfirmDeleteModal
                open={deleteTarget !== null}
                title="Hapus Divisi"
                itemName={
                    deleteTarget
                        ? `${deleteTarget.code} - ${deleteTarget.name}`
                        : null
                }
                description="Divisi ini akan dihapus dari daftar. Surat yang sudah ada tidak terpengaruh."
                processing={deleting}
                onClose={() => setDeleteTarget(null)}
                onConfirm={() => {
                    if (!deleteTarget) {
                        return;
                    }
                    setDeleting(true);
                    router.delete(`/master/senders/${deleteTarget.id}`, {
                        onFinish: () => {
                            setDeleting(false);
                            setDeleteTarget(null);
                        },
                    });
                }}
            />
        </>
    );
}
