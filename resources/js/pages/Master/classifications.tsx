import { Head, router, useForm, usePage } from '@inertiajs/react';
import { perPageQuery } from '@/lib/pagination';
import { UnsavedGuard } from '@/lib/confirm';
import { ConfirmForm } from '@/components/ConfirmForm';
import { Pencil, Trash } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDeleteModal } from '@/components/ConfirmDeleteModal';
import { Pagination } from '@/components/Pagination';
import { Badge } from '@/components/StatusBadge';
import AppLayout from '@/layouts/AppLayout';
import type { Classification, Paginated, SharedPageProps } from '@/types';

export default function Classifications({
    classifications,
    filters,
}: {
    classifications: Paginated<Classification>;
    filters: { search: string };
}) {
    const { auth } = usePage<SharedPageProps>().props;
    const canManage = auth.permissions.includes('master.manage');
    const [search, setSearch] = useState(filters.search);
    const [editing, setEditing] = useState<Classification | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<Classification | null>(
        null,
    );
    const [deleting, setDeleting] = useState(false);

    const form = useForm({
        code: '',
        name: '',
        description: '',
        is_active: true,
    });

    function startEdit(item: Classification) {
        setEditing(item);
        form.setData({
            code: item.code,
            name: item.name,
            description: item.description ?? '',
            is_active: item.is_active,
        });
    }

    function cancelEdit() {
        setEditing(null);
        form.reset();
        form.setData('is_active', true);
    }

    function submit(e: React.FormEvent) {
        e.preventDefault();
        if (editing) {
            form.put(`/master/classifications/${editing.id}`, {
                onSuccess: () => cancelEdit(),
            });
            return;
        }
        form.post('/master/classifications', {
            onSuccess: () => form.reset(),
        });
    }

    return (
        <AppLayout
            title="Klasifikasi Arsip"
            subtitle="Master kode klasifikasi surat dan penomoran otomatis"
        >
            <Head title="Klasifikasi Arsip" />
            <UnsavedGuard dirty={form.isDirty} />

            <div className="grid gap-6 lg:grid-cols-3">
                <div className={canManage ? 'lg:col-span-2' : 'lg:col-span-3'}>
                    <div className="mb-4 flex gap-2">
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    router.get(
                                        '/master/classifications',
                                        { search, ...perPageQuery() },
                                        { preserveState: true },
                                    );
                                }
                            }}
                            placeholder="Cari kode atau nama klasifikasi..."
                            className="min-h-11 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm sm:min-h-10"
                        />
                        <button
                            type="button"
                            onClick={() =>
                                router.get(
                                    '/master/classifications',
                                    { search, ...perPageQuery() },
                                    { preserveState: true },
                                )
                            }
                            className="min-h-11 shrink-0 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 sm:min-h-10"
                        >
                            Cari
                        </button>
                    </div>

                    <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs md:block">
                        <div className="max-h-[70vh] overflow-auto">
                            <table className="table-sticky-actions min-w-full divide-y divide-slate-200 text-sm">
                                <thead className="sticky top-0 z-10 bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Kode</th>
                                        <th className="px-4 py-3">
                                            Nama Klasifikasi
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
                                    {classifications.data.map((item) => (
                                        <tr
                                            key={item.id}
                                            className="hover:bg-slate-50"
                                        >
                                            <td className="px-4 py-3 font-mono font-semibold whitespace-nowrap text-blue-800">
                                                {item.code}
                                            </td>
                                            <td className="px-4 py-3">
                                                <p className="font-medium text-slate-900">
                                                    {item.name}
                                                </p>
                                                {item.description && (
                                                    <p className="text-xs text-slate-500">
                                                        {item.description}
                                                    </p>
                                                )}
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
                                                            onClick={() =>
                                                                startEdit(item)
                                                            }
                                                            title="Ubah"
                                                            aria-label="Ubah"
                                                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-800 transition hover:bg-amber-100 pointer-coarse:h-11 pointer-coarse:w-11"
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
                                                            aria-label="Hapus"
                                                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700 transition hover:bg-rose-100 pointer-coarse:h-11 pointer-coarse:w-11"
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
                                </tbody>
                            </table>
                        </div>
                        <Pagination
                            links={classifications.links}
                            from={classifications.from}
                            to={classifications.to}
                            total={classifications.total}
                        />
                    </div>

                    <div className="space-y-3 md:hidden">
                        {classifications.data.map((item) => (
                            <div
                                key={`card-${item.id}`}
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
                                <p className="mt-1.5 text-sm font-semibold text-slate-900">
                                    {item.name}
                                </p>
                                {item.description && (
                                    <p className="mt-0.5 text-xs text-slate-500">
                                        {item.description}
                                    </p>
                                )}
                                {canManage && (
                                    <div className="mt-3 flex items-center justify-end gap-2">
                                        <button
                                            type="button"
                                            onClick={() => startEdit(item)}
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
                        {classifications.data.length === 0 && (
                            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 shadow-xs">
                                Tidak ada data klasifikasi.
                            </div>
                        )}
                        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                            <Pagination
                                links={classifications.links}
                                from={classifications.from}
                                to={classifications.to}
                                total={classifications.total}
                            />
                        </div>
                    </div>
                </div>

                {canManage && (
                    <ConfirmForm
                        onConfirm={submit}
                        className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                    >
                        <h2 className="text-base font-semibold text-slate-900">
                            {editing
                                ? `Ubah Klasifikasi (${editing.code})`
                                : 'Tambah Klasifikasi'}
                        </h2>
                        <div>
                            <label className="mb-1 block text-xs font-medium text-slate-600">
                                Kode Klasifikasi{' '}
                                <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="text"
                                required
                                value={form.data.code}
                                onChange={(e) =>
                                    form.setData('code', e.target.value)
                                }
                                placeholder="Contoh: OT.01.01"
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
                                Nama Klasifikasi{' '}
                                <span className="text-rose-500">*</span>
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
                        <div>
                            <label className="mb-1 block text-xs font-medium text-slate-600">
                                Keterangan{' '}
                                <span className="font-normal text-slate-400">
                                    (Opsional)
                                </span>
                            </label>
                            <textarea
                                rows={3}
                                value={form.data.description}
                                onChange={(e) =>
                                    form.setData('description', e.target.value)
                                }
                                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                            />
                        </div>
                        <label className="flex min-h-11 items-center gap-2 text-sm text-slate-700">
                            <input
                                type="checkbox"
                                className="h-4 w-4"
                                checked={form.data.is_active}
                                onChange={(e) =>
                                    form.setData('is_active', e.target.checked)
                                }
                            />
                            Aktif digunakan
                        </label>
                        <div className="flex gap-2">
                            <button
                                type="submit"
                                disabled={form.processing}
                                className="min-h-11 flex-1 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 sm:min-h-10"
                            >
                                {editing ? 'Simpan Perubahan' : 'Tambah'}
                            </button>
                            {editing && (
                                <button
                                    type="button"
                                    onClick={cancelEdit}
                                    className="min-h-11 rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-700 hover:bg-slate-50 sm:min-h-10"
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
                title="Hapus Klasifikasi Arsip"
                itemName={
                    deleteTarget
                        ? `${deleteTarget.code} - ${deleteTarget.name}`
                        : null
                }
                description="Klasifikasi ini hanya dapat dihapus jika belum digunakan oleh surat keluar."
                processing={deleting}
                onClose={() => setDeleteTarget(null)}
                onConfirm={() => {
                    if (!deleteTarget) {
                        return;
                    }
                    setDeleting(true);
                    router.delete(
                        `/master/classifications/${deleteTarget.id}`,
                        {
                            onFinish: () => {
                                setDeleting(false);
                                setDeleteTarget(null);
                            },
                        },
                    );
                }}
            />
        </AppLayout>
    );
}
