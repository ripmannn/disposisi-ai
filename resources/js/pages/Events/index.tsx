import { Head, router, useForm, usePage } from '@inertiajs/react';
import { formatDateTime } from '@/lib/format';
import { UnsavedGuard } from '@/lib/confirm';
import { SelectMenu } from '@/components/SelectMenu';
import { ConfirmForm } from '@/components/ConfirmForm';
import { useMemo, useState } from 'react';
import { ConfirmDeleteModal } from '@/components/ConfirmDeleteModal';
import { Badge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/EmptyState';
import AppLayout from '@/layouts/AppLayout';
import type { EventItem, SharedPageProps } from '@/types';

type EmployeeOption = {
    id: number;
    name: string;
    position: string | null;
    unit: string | null;
};

export default function EventsIndex({
    events,
    employees,
    filters,
    eventTypes,
}: {
    events: EventItem[];
    employees: EmployeeOption[];
    filters: { event_type: string; search: string };
    eventTypes: string[];
}) {
    const { auth } = usePage<SharedPageProps>().props;
    const canCreate = auth.permissions.includes('events.create');
    const canUpdate = auth.permissions.includes('events.update');
    const canDelete = auth.permissions.includes('events.delete');
    const canExport = auth.permissions.includes('events.export');

    const [currentMonth, setCurrentMonth] = useState(() => {
        const now = new Date();
        return new Date(now.getFullYear(), now.getMonth(), 1);
    });
    const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
    const [draggingEvent, setDraggingEvent] = useState<EventItem | null>(null);
    const [filterType, setFilterType] = useState(filters.event_type);
    const [deleteTarget, setDeleteTarget] = useState<EventItem | null>(null);
    const [deleting, setDeleting] = useState(false);

    const form = useForm({
        title: '',
        start_at: new Date().toISOString().slice(0, 16),
        end_at: new Date(Date.now() + 3600 * 1000).toISOString().slice(0, 16),
        location: '',
        event_type: eventTypes[0] ?? 'Rapat',
        notes: '',
        participant_ids: [] as number[],
    });

    const calendarCells = useMemo(() => {
        const year = currentMonth.getFullYear();
        const month = currentMonth.getMonth();
        const firstDay = new Date(year, month, 1);
        const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        const cells: Array<{ dateStr: string; dayNumber: number | null }> = [];
        for (let i = 0; i < startOffset; i++) {
            cells.push({ dateStr: `empty-start-${i}`, dayNumber: null });
        }
        for (let day = 1; day <= daysInMonth; day++) {
            const mm = String(month + 1).padStart(2, '0');
            const dd = String(day).padStart(2, '0');
            cells.push({ dateStr: `${year}-${mm}-${dd}`, dayNumber: day });
        }
        return cells;
    }, [currentMonth]);

    function openNewForDate(dateStr: string) {
        if (!canCreate) {
            return;
        }
        setEditingEvent(null);
        form.setData({
            title: '',
            start_at: `${dateStr}T09:00`,
            end_at: `${dateStr}T11:00`,
            location: '',
            event_type: eventTypes[0] ?? 'Rapat',
            notes: '',
            participant_ids: [],
        });
    }

    function openEdit(ev: EventItem) {
        setEditingEvent(ev);
        form.setData({
            title: ev.title,
            start_at: ev.start_at,
            end_at: ev.end_at,
            location: ev.location ?? '',
            event_type: ev.event_type,
            notes: ev.notes ?? '',
            participant_ids: ev.participant_ids,
        });
    }

    function toggleParticipant(id: number) {
        const exists = form.data.participant_ids.includes(id);
        form.setData(
            'participant_ids',
            exists
                ? form.data.participant_ids.filter((p) => p !== id)
                : [...form.data.participant_ids, id],
        );
    }

    function submit(e: React.FormEvent) {
        e.preventDefault();
        if (editingEvent) {
            form.put(`/events/${editingEvent.id}`, {
                onSuccess: () => {
                    setEditingEvent(null);
                    form.reset();
                },
            });
            return;
        }
        form.post('/events', { onSuccess: () => form.reset() });
    }

    function handleDropOnDay(targetDateStr: string) {
        if (!draggingEvent || !canUpdate) {
            return;
        }
        const startTime = draggingEvent.start_at.slice(11, 16) || '09:00';
        const endTime = draggingEvent.end_at.slice(11, 16) || '11:00';
        router.patch(
            `/events/${draggingEvent.id}/reschedule`,
            {
                start_at: `${targetDateStr}T${startTime}`,
                end_at: `${targetDateStr}T${endTime}`,
            },
            { preserveScroll: true },
        );
        setDraggingEvent(null);
    }

    const monthTitle = currentMonth.toLocaleDateString('id-ID', {
        month: 'long',
        year: 'numeric',
    });

    return (
        <AppLayout
            title="Jadwal Kegiatan Sestama"
            subtitle="Kalender interaktif kegiatan pimpinan dengan dukungan drag & drop penjadwalan ulang"
            actions={
                <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                    <SelectMenu
                        value={filterType}
                        onChange={(value) => {
                            setFilterType(value);
                            router.get(
                                '/events',
                                { event_type: value },
                                { preserveState: true },
                            );
                        }}
                        placeholder="Semua Jenis"
                        className="min-w-[10rem] flex-1 sm:w-40 sm:flex-none"
                        options={[
                            { value: '', label: 'Semua Jenis' },
                            ...eventTypes.map((t) => ({ value: t, label: t })),
                        ]}
                    />
                    {canExport && (
                        <a
                            href="/api/events/export"
                            className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:min-h-10"
                        >
                            Ekspor Excel
                        </a>
                    )}
                </div>
            }
        >
            <Head title="Jadwal Kegiatan" />
            <UnsavedGuard dirty={form.isDirty} />

            <div className="grid gap-6 xl:grid-cols-3">
                <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs xl:col-span-2">
                    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <h2 className="text-base font-bold text-slate-900 capitalize">
                            {monthTitle}
                        </h2>
                        <div className="flex flex-wrap gap-1.5">
                            <button
                                type="button"
                                onClick={() =>
                                    setCurrentMonth(
                                        (m) =>
                                            new Date(
                                                m.getFullYear(),
                                                m.getMonth() - 1,
                                                1,
                                            ),
                                    )
                                }
                                className="min-h-11 flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 sm:min-h-9 sm:flex-none"
                            >
                                Sebelumnya
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    const now = new Date();
                                    setCurrentMonth(
                                        new Date(
                                            now.getFullYear(),
                                            now.getMonth(),
                                            1,
                                        ),
                                    );
                                }}
                                className="min-h-11 flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 sm:min-h-9 sm:flex-none"
                            >
                                Bulan Ini
                            </button>
                            <button
                                type="button"
                                onClick={() =>
                                    setCurrentMonth(
                                        (m) =>
                                            new Date(
                                                m.getFullYear(),
                                                m.getMonth() + 1,
                                                1,
                                            ),
                                    )
                                }
                                className="min-h-11 flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 sm:min-h-9 sm:flex-none"
                            >
                                Berikutnya
                            </button>
                        </div>
                    </div>

                    <div className="overflow-x-auto pb-1">
                        <div className="min-w-[520px] sm:min-w-0">
                            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-500">
                                {[
                                    'Sen',
                                    'Sel',
                                    'Rab',
                                    'Kam',
                                    'Jum',
                                    'Sab',
                                    'Min',
                                ].map((d) => (
                                    <div key={d} className="py-1.5">
                                        {d}
                                    </div>
                                ))}
                            </div>

                            <div className="grid grid-cols-7 gap-1">
                                {calendarCells.map((cell) => {
                                    if (cell.dayNumber === null) {
                                        return (
                                            <div
                                                key={cell.dateStr}
                                                className="min-h-16 rounded-xl bg-slate-50/60 sm:min-h-24"
                                            />
                                        );
                                    }

                                    const dayEvents = events.filter((ev) =>
                                        ev.start_at.startsWith(cell.dateStr),
                                    );
                                    return (
                                        <div
                                            key={cell.dateStr}
                                            onDragOver={(e) =>
                                                e.preventDefault()
                                            }
                                            onDrop={() =>
                                                handleDropOnDay(cell.dateStr)
                                            }
                                            onClick={() =>
                                                openNewForDate(cell.dateStr)
                                            }
                                            className="min-h-16 cursor-pointer rounded-xl border border-slate-200 bg-white p-1.5 transition hover:border-blue-300 hover:bg-blue-50/30 sm:min-h-24"
                                        >
                                            <span className="text-xs font-semibold text-slate-700">
                                                {cell.dayNumber}
                                            </span>
                                            <div className="mt-1 space-y-1">
                                                {dayEvents.map((ev) => (
                                                    <button
                                                        key={ev.id}
                                                        type="button"
                                                        draggable={canUpdate}
                                                        onDragStart={() =>
                                                            setDraggingEvent(ev)
                                                        }
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            openEdit(ev);
                                                        }}
                                                        className="block w-full truncate rounded-md bg-blue-600 px-1.5 py-0.5 text-left text-[10px] font-medium text-white shadow-xs hover:bg-blue-700"
                                                        title={`${ev.start_at.slice(11, 16)} ${ev.title}`}
                                                    >
                                                        {ev.start_at.slice(
                                                            11,
                                                            16,
                                                        )}{' '}
                                                        {ev.title}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 md:hidden">
                        <p className="text-xs font-semibold text-slate-600">
                            Daftar Kegiatan ({events.length})
                        </p>
                        {events.length === 0 ? (
                            <EmptyState
                                compact
                                title="Belum ada kegiatan terjadwal"
                            />
                        ) : (
                            <div className="space-y-2">
                                {events.map((ev) => (
                                    <button
                                        key={`mobile-ev-${ev.id}`}
                                        type="button"
                                        onClick={() => openEdit(ev)}
                                        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left transition hover:border-blue-300 hover:bg-blue-50"
                                    >
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-xs font-semibold text-slate-900">
                                                {ev.title}
                                            </p>
                                            <p className="truncate text-[11px] text-slate-500">
                                                {ev.start_at.replace('T', ' ')}
                                            </p>
                                        </div>
                                        <Badge variant="blue">
                                            {ev.event_type}
                                        </Badge>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                <div className="space-y-4">
                    {(canCreate || (canUpdate && editingEvent)) && (
                        <ConfirmForm
                            onConfirm={submit}
                            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                        >
                            <div className="flex items-center justify-between">
                                <h3 className="text-base font-semibold text-slate-900">
                                    {editingEvent
                                        ? 'Detail / Ubah Agenda'
                                        : 'Tambah Agenda Baru'}
                                </h3>
                                {editingEvent && (
                                    <Badge variant="blue">
                                        {editingEvent.event_type}
                                    </Badge>
                                )}
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-medium text-slate-700">
                                    Judul Kegiatan{' '}
                                    <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={form.data.title}
                                    onChange={(e) =>
                                        form.setData('title', e.target.value)
                                    }
                                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                />
                            </div>

                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-slate-700">
                                        Mulai{' '}
                                        <span className="text-rose-500">*</span>
                                    </label>
                                    <input
                                        type="datetime-local"
                                        required
                                        value={form.data.start_at}
                                        onChange={(e) =>
                                            form.setData(
                                                'start_at',
                                                e.target.value,
                                            )
                                        }
                                        className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-slate-700">
                                        Selesai{' '}
                                        <span className="text-rose-500">*</span>
                                    </label>
                                    <input
                                        type="datetime-local"
                                        required
                                        value={form.data.end_at}
                                        onChange={(e) =>
                                            form.setData(
                                                'end_at',
                                                e.target.value,
                                            )
                                        }
                                        className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
                                    />
                                </div>
                            </div>

                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-slate-700">
                                        Jenis Kegiatan{' '}
                                        <span className="text-rose-500">*</span>
                                    </label>
                                    <SelectMenu
                                        value={form.data.event_type}
                                        onChange={(value) =>
                                            form.setData('event_type', value)
                                        }
                                        className="w-full"
                                        options={eventTypes.map((t) => ({
                                            value: t,
                                            label: t,
                                        }))}
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-slate-700">
                                        Lokasi
                                    </label>
                                    <input
                                        type="text"
                                        value={form.data.location}
                                        onChange={(e) =>
                                            form.setData(
                                                'location',
                                                e.target.value,
                                            )
                                        }
                                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-medium text-slate-700">
                                    Peserta Pegawai
                                </label>
                                <div className="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2">
                                    {employees.map((emp) => (
                                        <label
                                            key={emp.id}
                                            className="flex min-h-10 items-center gap-2.5 rounded-lg px-2 py-1.5 text-xs text-slate-700 hover:bg-slate-50 sm:min-h-8 sm:py-1"
                                        >
                                            <input
                                                type="checkbox"
                                                className="h-4 w-4 shrink-0"
                                                checked={form.data.participant_ids.includes(
                                                    emp.id,
                                                )}
                                                onChange={() =>
                                                    toggleParticipant(emp.id)
                                                }
                                            />
                                            <span>{emp.name}</span>
                                        </label>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-medium text-slate-700">
                                    Catatan
                                </label>
                                <textarea
                                    rows={2}
                                    value={form.data.notes}
                                    onChange={(e) =>
                                        form.setData('notes', e.target.value)
                                    }
                                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                />
                            </div>

                            <div className="flex flex-wrap gap-2">
                                <button
                                    type="submit"
                                    disabled={form.processing}
                                    className="min-h-11 flex-1 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 sm:min-h-10"
                                >
                                    {editingEvent
                                        ? 'Simpan Perubahan'
                                        : 'Simpan Agenda'}
                                </button>
                                {editingEvent && canDelete && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setDeleteTarget(editingEvent)
                                        }
                                        className="min-h-11 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 sm:min-h-10"
                                    >
                                        Hapus
                                    </button>
                                )}
                                {editingEvent && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setEditingEvent(null);
                                            form.reset();
                                        }}
                                        className="min-h-11 rounded-xl border border-slate-300 px-3.5 py-2 text-xs sm:min-h-10"
                                    >
                                        Batal
                                    </button>
                                )}
                            </div>
                        </ConfirmForm>
                    )}

                    {!canCreate && editingEvent && (
                        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                            <Badge variant="blue">
                                {editingEvent.event_type}
                            </Badge>
                            <h3 className="mt-2 text-base font-bold text-slate-900">
                                {editingEvent.title}
                            </h3>
                            <p className="mt-1 text-xs text-slate-600">
                                {formatDateTime(editingEvent.start_at)} —{' '}
                                {formatDateTime(editingEvent.end_at)}
                            </p>
                            <p className="mt-1 text-xs text-slate-600">
                                Lokasi: {editingEvent.location ?? '-'}
                            </p>
                            {editingEvent.notes && (
                                <p className="mt-2 text-xs text-slate-700">
                                    {editingEvent.notes}
                                </p>
                            )}
                            <p className="mt-3 text-xs font-semibold text-slate-700">
                                Peserta ({editingEvent.participants.length}):{' '}
                                {editingEvent.participants
                                    .map((p) => p.name)
                                    .join(', ') || '-'}
                            </p>
                        </div>
                    )}
                </div>
            </div>

            <ConfirmDeleteModal
                open={deleteTarget !== null}
                title="Hapus Agenda Kegiatan"
                itemName={deleteTarget ? deleteTarget.title : null}
                description="Agenda kegiatan ini akan dihapus dari kalender Sestama."
                processing={deleting}
                onClose={() => setDeleteTarget(null)}
                onConfirm={() => {
                    if (!deleteTarget) {
                        return;
                    }
                    setDeleting(true);
                    router.delete(`/events/${deleteTarget.id}`, {
                        onSuccess: () => {
                            setEditingEvent(null);
                            form.reset();
                        },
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
