import { Head, router, useForm, usePage } from '@inertiajs/react';
import { UnsavedGuard } from '@/lib/confirm';
import { ConfirmForm } from '@/components/ConfirmForm';
import { Pencil, Trash } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDeleteModal } from '@/components/ConfirmDeleteModal';
import { Badge } from '@/components/StatusBadge';
import AppLayout from '@/layouts/AppLayout';
import type { LetterLevel, SharedPageProps } from '@/types';

export default function LetterLevels({
    letterLevels,
}: {
    letterLevels: LetterLevel[];
}) {
    const { auth } = usePage<SharedPageProps>().props;
    const canManage = auth.permissions.includes('master.manage');
    const [editing, setEditing] = useState<LetterLevel | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<LetterLevel | null>(null);
    const [deleting, setDeleting] = useState(false);
    const form = useForm({ code: '', name: '', is_active: true });

    function submit(e: React.FormEvent) {
        e.preventDefault();
        if (editing) {
            form.put(`/master/letter-levels/${editing.id}`, {
                onSuccess: () => {
                    setEditing(null);
                    form.reset();
                },
            });
            return;
        }
        form.post('/master/letter-levels', { onSuccess: () => form.reset() });
    }

    return (
        <AppLayout
            title="Tingkatan Surat"
            subtitle="Master sifat dan tingkatan kerahasiaan surat keluar"
        >
            <Head title="Tingkatan Surat" />
            <UnsavedGuard dirty={form.isDirty} />

            <div className="grid gap-6 lg:grid-cols-3">
                <div className={canManage ? 'lg:col-span-2' : 'lg:col-span-3'}>
                    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                        <table className="min-w-full divide-y divide-slate-200 text-sm">
                            <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase">
                                <tr>
                                    <th className="px-4 py-3">Kode</th>
                                    <th className="px-4 py-3">
                                        Nama Tingkatan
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
                                {letterLevels.map((item) => (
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
                                            <td className="px-4 py-3 text-right">
                                                <div className="inline-flex items-center gap-1.5">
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
                                                        title="Ubah"
                                                        aria-label="Ubah"
                                                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-800 transition hover:bg-amber-100"
                                                    >
                                                        <Pencil className="h-4 w-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setDeleteTarget(
                                                                item,
                                                            )
                                                        }
                                                        title="Hapus"
                                                        aria-label="Hapus"
                                                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700 transition hover:bg-rose-100"
                                                    >
                                                        <Trash className="h-4 w-4" />
                                                    </button>
                                                </div>
                                            </td>
                                        )}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {canManage && (
                    <ConfirmForm
                        onConfirm={submit}
                        className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                    >
                        <h2 className="text-base font-semibold text-slate-900">
                            {editing
                                ? 'Ubah Tingkatan Surat'
                                : 'Tambah Tingkatan Surat'}
                        </h2>
                        <div>
                            <label className="mb-1 block text-xs font-medium text-slate-600">
                                Kode <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="text"
                                required
                                value={form.data.code}
                                onChange={(e) =>
                                    form.setData('code', e.target.value)
                                }
                                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                            />
                            {form.errors.code && (
                                <p className="mt-1 text-xs text-rose-600">
                                    {form.errors.code}
                                </p>
                            )}
                        </div>
                        <div>
                            <label className="mb-1 block text-xs font-medium text-slate-600">
                                Nama <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="text"
                                required
                                value={form.data.name}
                                onChange={(e) =>
                                    form.setData('name', e.target.value)
                                }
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
                title="Hapus Tingkatan Surat"
                itemName={
                    deleteTarget
                        ? `${deleteTarget.code} — ${deleteTarget.name}`
                        : null
                }
                description="Tingkatan surat hanya dapat dihapus jika belum digunakan oleh surat keluar."
                processing={deleting}
                onClose={() => setDeleteTarget(null)}
                onConfirm={() => {
                    if (!deleteTarget) {
                        return;
                    }
                    setDeleting(true);
                    router.delete(`/master/letter-levels/${deleteTarget.id}`, {
                        onFinish: () => {
                            setDeleting(false);
                            setDeleteTarget(null);
                        },
                    });
                }}
            />
        </AppLayout>
    );
}
