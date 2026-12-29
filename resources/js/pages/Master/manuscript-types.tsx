import { Head, router, useForm, usePage } from '@inertiajs/react';
import { UnsavedGuard } from '@/lib/confirm';
import { ConfirmForm } from '@/components/ConfirmForm';
import { Pencil, Trash } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDeleteModal } from '@/components/ConfirmDeleteModal';
import { Pagination } from '@/components/Pagination';
import { Badge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/EmptyState';
import { SearchInput } from '@/components/SearchInput';
import AppLayout from '@/layouts/AppLayout';
import { useDebouncedSearch } from '@/lib/useDebouncedSearch';
import type { ManuscriptType, Paginated, SharedPageProps } from '@/types';

export default function ManuscriptTypes({
    manuscriptTypes,
    filters,
}: {
    manuscriptTypes: Paginated<ManuscriptType>;
    filters: { search: string };
}) {
    const { auth } = usePage<SharedPageProps>().props;
    const canManage = auth.permissions.includes('master.manage');
    const { search, onSearchChange, submitSearch, clearSearch } =
        useDebouncedSearch('/master/manuscript-types', filters.search);
    const emptyState = filters.search ? (
        <EmptyState filtered onResetFilters={clearSearch} />
    ) : (
        <EmptyState
            title="Belum ada jenis naskah"
            description="Tambahkan jenis naskah dinas lewat formulir di samping."
        />
    );
    const [editing, setEditing] = useState<ManuscriptType | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<ManuscriptType | null>(
        null,
    );
    const [deleting, setDeleting] = useState(false);
    const form = useForm({ code: '', name: '', is_active: true });

    function submit(e: React.FormEvent) {
        e.preventDefault();
        if (editing) {
            form.put(`/master/manuscript-types/${editing.id}`, {
                onSuccess: () => {
                    setEditing(null);
                    form.reset();
                },
            });
            return;
        }
        form.post('/master/manuscript-types', {
            onSuccess: () => form.reset(),
        });
    }

    return (
        <AppLayout
            title="Jenis Naskah Dinas"
            subtitle="Master jenis naskah surat keluar instansi"
        >
            <Head title="Jenis Naskah" />
            <UnsavedGuard dirty={form.isDirty} />

            <div className="grid gap-6 lg:grid-cols-3">
                <div className={canManage ? 'lg:col-span-2' : 'lg:col-span-3'}>
                    <SearchInput
                        value={search}
                        onChange={onSearchChange}
                        onSubmit={submitSearch}
                        onClear={clearSearch}
                        placeholder="Cari kode atau nama jenis naskah..."
                        className="mb-4 sm:max-w-md"
                    />

                    <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs md:block">
                        <div className="max-h-[70vh] overflow-auto">
                            <table className="table-sticky-actions min-w-full divide-y divide-slate-200 text-sm">
                                <thead className="sticky top-0 z-10 bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Kode</th>
                                        <th className="px-4 py-3">
                                            Nama Jenis Naskah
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
                                    {manuscriptTypes.data.length === 0 && (
                                        <tr>
                                            <td colSpan={canManage ? 4 : 3}>
                                                {emptyState}
                                            </td>
                                        </tr>
                                    )}
                                    {manuscriptTypes.data.map((item) => (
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
                    </div>

                    <div className="space-y-3 md:hidden">
                        {manuscriptTypes.data.length === 0 && (
                            <div className="rounded-2xl border border-slate-200 bg-white shadow-xs">
                                {emptyState}
                            </div>
                        )}
                        {manuscriptTypes.data.map((item) => (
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
                    </div>

                    <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs empty:hidden">
                        <Pagination
                            links={manuscriptTypes.links}
                            from={manuscriptTypes.from}
                            to={manuscriptTypes.to}
                            total={manuscriptTypes.total}
                        />
                    </div>
                </div>

                {canManage && (
                    <ConfirmForm
                        onConfirm={submit}
                        className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                    >
                        <h2 className="text-base font-semibold text-slate-900">
                            {editing
                                ? 'Ubah Jenis Naskah'
                                : 'Tambah Jenis Naskah'}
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
                        <label className="flex min-h-11 items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                className="h-4 w-4"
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
                title="Hapus Jenis Naskah"
                itemName={
                    deleteTarget
                        ? `${deleteTarget.code} - ${deleteTarget.name}`
                        : null
                }
                description="Jenis naskah hanya dapat dihapus jika belum digunakan oleh surat keluar."
                processing={deleting}
                onClose={() => setDeleteTarget(null)}
                onConfirm={() => {
                    if (!deleteTarget) {
                        return;
                    }
                    setDeleting(true);
                    router.delete(
                        `/master/manuscript-types/${deleteTarget.id}`,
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
