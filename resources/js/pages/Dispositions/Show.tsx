import {
    Head,
    Link,
    router,
    useForm,
    useHttp,
    usePage,
} from '@inertiajs/react';
import { DispositionStatusBadge } from '@/components/StatusBadge';
import AppLayout from '@/layouts/AppLayout';
import type { Disposition, SharedPageProps } from '@/types';

type DispositionActionOption = {
    number: number;
    label: string;
};

type RosterUser = {
    id: number;
    name: string;
    position: string | null;
    unit: string | null;
};

type TemplateHeader = {
    institution_name: string;
    unit_name: string;
    title: string;
};

function formatIndonesianDate(value?: string | null): string {
    if (!value) {
        return '';
    }
    const parsed = new Date(`${value.slice(0, 10)}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) {
        return value;
    }
    return parsed.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
}

function BpsEmblem() {
    return (
        <img
            src="/images/logo.png"
            alt="Logo Instansi"
            className="mx-auto h-11 w-auto object-contain"
        />
    );
}

export default function DispositionsShow({
    disposition,
    statusOptions,
    dispositionActions,
    rosterUsers,
    templateHeader,
}: {
    disposition: Disposition;
    statusOptions: string[];
    dispositionActions: DispositionActionOption[];
    rosterUsers: RosterUser[];
    templateHeader: TemplateHeader;
}) {
    const { auth } = usePage<SharedPageProps>().props;
    const canEditRole =
        auth.user?.roles.some(
            (r) =>
                r.slug === 'super_admin' ||
                r.slug === 'admin' ||
                r.slug === 'pimpinan',
        ) ?? false;
    const canEdit =
        canEditRole && auth.permissions.includes('dispositions.update');
    const canGenerate = auth.permissions.includes('dispositions.generate_docx');
    const canRespond =
        auth.permissions.includes('dispositions.respond') ||
        auth.permissions.includes('dispositions.update');

    const generateHttp = useHttp({});
    const statusForm = useForm({
        status: disposition.status,
        response_notes: '',
    });

    function generateDocx() {
        void generateHttp.post(`/api/dispositions/${disposition.id}/generate`, {
            onSuccess: () => router.reload({ only: ['disposition'] }),
        });
    }

    function submitStatus(e: React.FormEvent) {
        e.preventDefault();
        statusForm.patch(`/dispositions/${disposition.id}/status`, {
            onSuccess: () => statusForm.setData('response_notes', ''),
        });
    }

    const letter = disposition.incoming_letter;
    const selectedActions = new Set((disposition.actions ?? []).map(Number));
    const assignedUserIds = new Set(
        (disposition.recipients ?? []).map((r) => r.user_id),
    );

    const urgencyCode =
        letter?.urgency === 'Sangat Penting'
            ? 'S'
            : letter?.urgency === 'Rahasia'
              ? 'R'
              : 'B';

    const letterDateDisplay = formatIndonesianDate(letter?.letter_date);
    const receivedDateDisplay = formatIndonesianDate(letter?.received_date);
    const dueDateDisplay = formatIndonesianDate(disposition.due_date);

    return (
        <AppLayout
            title={`Lembar Disposisi ${disposition.disposition_number}`}
            subtitle={letter?.subject ?? ''}
            backHref="/dispositions"
            actions={
                <div className="flex flex-wrap gap-2">
                    {canEdit && (
                        <Link
                            href={`/dispositions/${disposition.id}/edit`}
                            className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                        >
                            Ubah Disposisi
                        </Link>
                    )}
                    {canGenerate && (
                        <>
                            <button
                                type="button"
                                onClick={generateDocx}
                                disabled={generateHttp.processing}
                                className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                            >
                                {generateHttp.processing
                                    ? 'Membuat DOCX...'
                                    : 'Generate DOCX'}
                            </button>
                            <a
                                href={`/api/dispositions/${disposition.id}/download`}
                                className="rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                            >
                                Unduh DOCX
                            </a>
                        </>
                    )}
                    <button
                        type="button"
                        onClick={() => window.print()}
                        className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                        Cetak Lembar Disposisi
                    </button>
                </div>
            }
        >
            <Head
                title={`Lembar Disposisi ${disposition.disposition_number}`}
            />

            <div className="grid gap-6 xl:grid-cols-4 print:block">
                {/* Official Printable Lembar Disposisi matching uploaded template */}
                <div className="xl:col-span-3 print:w-full">
                    <div className="mx-auto max-w-[820px] rounded-2xl border border-slate-200 bg-white p-6 shadow-xs print:max-w-none print:rounded-none print:border-none print:p-0 print:shadow-none">
                        <div className="font-serif text-[12px] leading-tight text-black">
                            {/* Official Kop / Header */}
                            <div className="mb-2 text-center">
                                <BpsEmblem />
                                <p className="mt-1 text-[13px] font-bold tracking-wide uppercase">
                                    {templateHeader.institution_name}
                                </p>
                                <p className="text-[12px] font-bold uppercase">
                                    {templateHeader.unit_name}
                                </p>
                            </div>

                            {/* Bordered Official Grid */}
                            <div className="border border-black">
                                <div className="border-b border-black py-1 text-center text-[13px] font-bold tracking-wide uppercase">
                                    {templateHeader.title}
                                </div>

                                {/* Top 2x2 Metadata Table */}
                                <div className="grid grid-cols-2 border-b border-black">
                                    <div className="border-r border-black px-2 py-1">
                                        <span className="inline-block w-36">
                                            No. Agenda/Registrasi
                                        </span>
                                        <span>: </span>
                                        <span className="font-bold">
                                            {letter?.agenda_number ?? '-'}
                                        </span>
                                    </div>
                                    <div className="px-2 py-1">
                                        <span className="inline-block w-28">
                                            Tkt. Surat*
                                        </span>
                                        <span>: </span>
                                        {(['S', 'R', 'B'] as const).map(
                                            (code, idx) => (
                                                <span key={code}>
                                                    {idx > 0 && ' / '}
                                                    <span
                                                        className={
                                                            urgencyCode === code
                                                                ? 'inline-flex h-5 w-5 items-center justify-center rounded-full border-2 border-blue-800 font-bold text-blue-900'
                                                                : ''
                                                        }
                                                    >
                                                        {code}
                                                    </span>
                                                </span>
                                            ),
                                        )}
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 border-b border-black">
                                    <div className="border-r border-black px-2 py-1">
                                        <span className="inline-block w-36">
                                            Tgl. Penerimaan
                                        </span>
                                        <span>: </span>
                                        <span>
                                            {receivedDateDisplay || '-'}
                                        </span>
                                    </div>
                                    <div className="px-2 py-1">
                                        <span className="inline-block w-28">
                                            Tgl. Penyelesaian
                                        </span>
                                        <span>: </span>
                                        <span>{dueDateDisplay}</span>
                                    </div>
                                </div>

                                {/* Middle Letter Info Block */}
                                <div className="space-y-0.5 border-b border-black px-2 py-1.5">
                                    <div className="flex">
                                        <span className="w-32 shrink-0">
                                            Tgl. dan No. Surat
                                        </span>
                                        <span className="mr-1">:</span>
                                        <span>
                                            {letterDateDisplay || '-'} dan{' '}
                                            {letter?.letter_number ?? '-'}
                                        </span>
                                    </div>
                                    <div className="flex">
                                        <span className="w-32 shrink-0">
                                            Dari
                                        </span>
                                        <span className="mr-1">:</span>
                                        <span>{letter?.sender ?? '-'}</span>
                                    </div>
                                    <div className="flex">
                                        <span className="w-32 shrink-0">
                                            Ringkasan isi
                                        </span>
                                        <span className="mr-1">:</span>
                                        <span>{letter?.subject ?? '-'}</span>
                                    </div>
                                    <div className="flex">
                                        <span className="w-32 shrink-0">
                                            Lampiran
                                        </span>
                                        <span className="mr-1">:</span>
                                        <span>
                                            {disposition.attachment_info ??
                                                letter?.file_name ??
                                                ''}
                                        </span>
                                    </div>
                                </div>

                                {/* 3-Column Body Table Header */}
                                <div className="grid grid-cols-12 border-b border-black text-center font-bold">
                                    <div className="col-span-3 border-r border-black py-1">
                                        Disposisi
                                    </div>
                                    <div className="col-span-5 border-r border-black py-1">
                                        Diteruskan kepada:
                                    </div>
                                    <div className="col-span-4 py-1">
                                        Catatan/Arahan
                                    </div>
                                </div>

                                {/* 3-Column Body */}
                                <div className="grid grid-cols-12">
                                    {/* Left Column: 1..20 Disposisi */}
                                    <div className="col-span-3 space-y-1 border-r border-black p-2 text-[11px]">
                                        {dispositionActions.map((act) => {
                                            const active = selectedActions.has(
                                                act.number,
                                            );
                                            return (
                                                <div
                                                    key={act.number}
                                                    className="flex items-start gap-1.5"
                                                >
                                                    <span
                                                        className={
                                                            active
                                                                ? 'inline-flex h-4.5 min-w-4.5 shrink-0 items-center justify-center rounded-full border-2 border-blue-800 px-0.5 text-[10px] font-bold text-blue-900'
                                                                : 'inline-block w-4.5 shrink-0 text-right'
                                                        }
                                                    >
                                                        {active
                                                            ? act.number
                                                            : `${act.number}.`}
                                                    </span>
                                                    <span
                                                        className={
                                                            active
                                                                ? 'font-bold text-blue-950'
                                                                : ''
                                                        }
                                                    >
                                                        {act.label}
                                                    </span>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {/* Middle Column: Diteruskan kepada */}
                                    <div className="col-span-5 space-y-1 border-r border-black p-2 text-[11px]">
                                        {rosterUsers.map((person, index) => {
                                            const num = index + 1;
                                            const assigned =
                                                assignedUserIds.has(person.id);
                                            return (
                                                <div key={person.id}>
                                                    <div className="flex items-start gap-1">
                                                        <span
                                                            className={
                                                                assigned
                                                                    ? 'inline-flex h-4.5 min-w-4.5 shrink-0 items-center justify-center rounded-full border-2 border-blue-800 px-0.5 text-[10px] font-bold text-blue-900'
                                                                    : 'inline-block w-4.5 shrink-0 font-semibold'
                                                            }
                                                        >
                                                            {assigned
                                                                ? num
                                                                : `${num}.`}
                                                        </span>
                                                        <span className="font-semibold">
                                                            {person.position ??
                                                                person.unit ??
                                                                'Pejabat / Staf'}{' '}
                                                            :
                                                        </span>
                                                    </div>
                                                    <div
                                                        className={`pl-6 ${assigned ? 'font-bold text-blue-950' : ''}`}
                                                    >
                                                        - {person.name}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {/* Right Column: Catatan/Arahan + Paraf */}
                                    <div className="col-span-4 flex flex-col justify-between">
                                        <div className="min-h-64 p-2.5 text-[11px] whitespace-pre-line">
                                            <p>{disposition.instruction}</p>
                                            {disposition.notes && (
                                                <p className="mt-3 text-slate-700">
                                                    Catatan: {disposition.notes}
                                                </p>
                                            )}
                                        </div>

                                        <div>
                                            <div className="border-y border-black py-1 text-center font-bold">
                                                Paraf
                                            </div>
                                            <div className="flex h-36 flex-col items-center justify-end p-2 text-center text-[10px]">
                                                <span className="text-slate-600">
                                                    {disposition.creator
                                                        ?.name ?? ''}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Screen-only Tindak Lanjut & Status Sidebar (hidden on print) */}
                <div className="space-y-4 print:hidden">
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                        <div className="mb-3 flex items-center justify-between">
                            <h3 className="text-sm font-semibold text-slate-900">
                                Status Disposisi
                            </h3>
                            <DispositionStatusBadge
                                status={disposition.status}
                            />
                        </div>
                        <p className="font-mono text-xs text-slate-500">
                            {disposition.disposition_number}
                        </p>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                        <h3 className="mb-3 text-sm font-semibold text-slate-900">
                            Penerima & Tindak Lanjut
                        </h3>
                        <div className="space-y-2.5">
                            {disposition.recipients?.map((rec) => (
                                <div
                                    key={rec.id}
                                    className="rounded-xl border border-slate-200 p-3"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <p className="text-xs font-semibold text-slate-900">
                                            {rec.user?.name}
                                        </p>
                                        <DispositionStatusBadge
                                            status={rec.status}
                                        />
                                    </div>
                                    {rec.response_notes && (
                                        <p className="mt-1.5 text-xs text-slate-600">
                                            {rec.response_notes}
                                        </p>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    {canRespond && (
                        <form
                            onSubmit={submitStatus}
                            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                        >
                            <h3 className="text-sm font-semibold text-slate-900">
                                Update Tindak Lanjut
                            </h3>
                            <div>
                                <label className="mb-1 block text-xs font-medium text-slate-700">
                                    Status
                                </label>
                                <select
                                    value={statusForm.data.status}
                                    onChange={(e) =>
                                        statusForm.setData(
                                            'status',
                                            e.target
                                                .value as Disposition['status'],
                                        )
                                    }
                                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                >
                                    {statusOptions.map((s) => (
                                        <option key={s} value={s}>
                                            {s}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-medium text-slate-700">
                                    Catatan Tindak Lanjut
                                </label>
                                <textarea
                                    rows={3}
                                    value={statusForm.data.response_notes}
                                    onChange={(e) =>
                                        statusForm.setData(
                                            'response_notes',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Tuliskan progres atau hasil tindak lanjut..."
                                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={statusForm.processing}
                                className="w-full rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                            >
                                {statusForm.processing
                                    ? 'Menyimpan...'
                                    : 'Simpan Tindak Lanjut'}
                            </button>
                        </form>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
