import { router, useForm } from '@inertiajs/react';
import { UnsavedGuard } from '@/lib/confirm';
import { ConfirmForm } from '@/components/ConfirmForm';
import { useState } from 'react';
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
}: {
    senders: Sender[];
    canManage: boolean;
}) {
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
                    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                        <table className="min-w-full divide-y divide-slate-200 text-sm">
                            <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase">
                                <tr>
                                    <th className="px-4 py-3">Singkatan</th>
                                    <th className="px-4 py-3">Nama Divisi</th>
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
                                            <td className="space-x-2 px-4 py-3 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setEditing(item);
                                                        form.setData({
                                                            code: item.code,
                                                            name: item.name,
                                                            is_active:
                                                                item.is_active,
                                                        });
                                                    }}
                                                    className="text-xs font-semibold text-blue-700 hover:underline"
                                                >
                                                    Ubah
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setDeleteTarget(item)
                                                    }
                                                    className="text-xs font-semibold text-rose-600 hover:underline"
                                                >
                                                    Hapus
                                                </button>
                                            </td>
                                        )}
                                    </tr>
                                ))}
                                {senders.length === 0 && (
                                    <tr>
                                        <td
                                            colSpan={canManage ? 4 : 3}
                                            className="px-4 py-8 text-center text-sm text-slate-500"
                                        >
                                            Belum ada divisi. Tambahkan di panel
                                            sebelah.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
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
                                className="flex-1 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white"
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
                                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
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
                        ? `${deleteTarget.code} — ${deleteTarget.name}`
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
