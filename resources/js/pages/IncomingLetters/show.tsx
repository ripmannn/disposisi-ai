import { Head, Link, usePage } from '@inertiajs/react';
import { formatDate } from '@/lib/format';
import {
    DispositionStatusBadge,
    ExtractionStatusBadge,
    LetterStatusBadge,
    UrgencyBadge,
} from '@/components/StatusBadge';
import AppLayout from '@/layouts/AppLayout';
import type { IncomingLetter, SharedPageProps } from '@/types';

export default function IncomingLettersShow({
    letter,
}: {
    letter: IncomingLetter;
}) {
    const { auth } = usePage<SharedPageProps>().props;
    const canDisposition =
        auth.permissions.includes('dispositions.create') &&
        letter.status === 'final';
    const canEdit = auth.permissions.includes('incoming_letters.update');

    return (
        <AppLayout
            title={`Surat Masuk ${letter.agenda_number ?? ''}`}
            subtitle={letter.subject ?? 'Detail dokumen surat masuk'}
            backHref="/incoming-letters"
            actions={
                <div className="flex flex-wrap items-center gap-2">
                    {canDisposition && (
                        <Link
                            href={`/dispositions/create?incoming_letter_id=${letter.id}`}
                            className="inline-flex min-h-11 items-center rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 sm:min-h-9"
                        >
                            + Buat Disposisi
                        </Link>
                    )}
                    {canEdit && (
                        <Link
                            href={`/incoming-letters/${letter.id}/edit`}
                            className="inline-flex min-h-11 items-center rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 sm:min-h-9"
                        >
                            {letter.status === 'draft'
                                ? 'Review & Verifikasi'
                                : 'Ubah'}
                        </Link>
                    )}
                </div>
            }
        >
            <Head title={`Detail ${letter.agenda_number ?? 'Surat Masuk'}`} />

            <div className="grid gap-6 lg:grid-cols-2">
                <div className="space-y-6">
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
                        <div className="mb-4 flex flex-wrap gap-2">
                            <LetterStatusBadge status={letter.status} />
                            <UrgencyBadge urgency={letter.urgency} />
                            <ExtractionStatusBadge
                                status={letter.extraction_status}
                            />
                        </div>

                        <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                            <Field
                                label="Nomor Agenda"
                                value={letter.agenda_number ?? '-'}
                                mono
                            />
                            <Field
                                label="Nomor Surat"
                                value={letter.letter_number ?? '-'}
                            />
                            <Field
                                label="Tanggal Surat"
                                value={formatDate(letter.letter_date)}
                            />
                            <Field
                                label="Tanggal Terima"
                                value={formatDate(letter.received_date)}
                            />
                            <Field
                                label="Pengirim"
                                value={letter.sender ?? '-'}
                                full
                            />
                            <Field
                                label="Perihal"
                                value={letter.subject ?? '-'}
                                full
                            />
                            <Field
                                label="Diinput Oleh"
                                value={letter.creator?.name ?? '-'}
                            />
                            <Field
                                label="Diverifikasi Oleh"
                                value={
                                    letter.verifier?.name ??
                                    'Belum diverifikasi'
                                }
                            />
                        </dl>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
                        <h3 className="mb-3 text-base font-semibold text-slate-900">
                            Riwayat Disposisi
                        </h3>
                        {!letter.dispositions ||
                        letter.dispositions.length === 0 ? (
                            <p className="text-xs text-slate-500">
                                {letter.status === 'draft'
                                    ? 'Surat berstatus draft belum dapat didisposisi.'
                                    : 'Belum ada disposisi untuk surat ini.'}
                            </p>
                        ) : (
                            <div className="space-y-3">
                                {letter.dispositions.map((disp) => (
                                    <Link
                                        key={disp.id}
                                        href={`/dispositions/${disp.id}`}
                                        className="block rounded-xl border border-slate-200 p-3 hover:bg-slate-50"
                                    >
                                        <div className="flex items-center justify-between">
                                            <span className="font-mono text-xs font-semibold text-blue-700">
                                                {disp.disposition_number}
                                            </span>
                                            <DispositionStatusBadge
                                                status={disp.status}
                                            />
                                        </div>
                                        <p className="mt-1 text-sm text-slate-800">
                                            {disp.instruction}
                                        </p>
                                    </Link>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">
                            Pratinjau Dokumen
                        </h3>
                        {letter.file_path && (
                            <a
                                href={`/incoming-letters/${letter.id}/preview`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex min-h-9 items-center text-xs font-semibold text-blue-700 hover:underline"
                            >
                                Buka Tab Baru
                            </a>
                        )}
                    </div>
                    {letter.file_path ? (
                        letter.file_mime === 'application/pdf' ? (
                            <iframe
                                src={`/incoming-letters/${letter.id}/preview`}
                                title="PDF Surat Masuk"
                                className="h-[60dvh] min-h-[300px] w-full rounded-xl border border-slate-200 sm:h-[560px]"
                            />
                        ) : (
                            <img
                                src={`/incoming-letters/${letter.id}/preview`}
                                alt={letter.file_name ?? 'Lampiran'}
                                className="max-h-[60dvh] w-full rounded-xl border border-slate-200 object-contain sm:max-h-[560px]"
                            />
                        )
                    ) : (
                        <div className="flex h-64 items-center justify-center rounded-xl bg-slate-50 text-xs text-slate-500">
                            Tidak ada file lampiran.
                        </div>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}

function Field({
    label,
    value,
    full = false,
    mono = false,
}: {
    label: string;
    value: string;
    full?: boolean;
    mono?: boolean;
}) {
    return (
        <div className={full ? 'sm:col-span-2' : ''}>
            <dt className="text-xs font-medium text-slate-500">{label}</dt>
            <dd
                className={`mt-0.5 break-words text-slate-900 ${mono ? 'font-mono font-semibold' : 'font-medium'}`}
            >
                {value}
            </dd>
        </div>
    );
}
