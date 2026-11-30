import { Head, Link, usePage } from '@inertiajs/react';
import { Badge } from '@/components/StatusBadge';
import AppLayout from '@/layouts/AppLayout';
import type { OutgoingLetter, SharedPageProps } from '@/types';

export default function OutgoingLettersShow({
    letter,
}: {
    letter: OutgoingLetter;
}) {
    const { auth } = usePage<SharedPageProps>().props;
    const canEdit = auth.permissions.includes('outgoing_letters.update');

    return (
        <AppLayout
            title={`Surat Keluar ${letter.letter_number}`}
            subtitle={letter.subject}
            actions={
                <div className="flex gap-2">
                    {canEdit && (
                        <Link
                            href={`/outgoing-letters/${letter.id}/edit`}
                            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
                        >
                            Ubah
                        </Link>
                    )}
                    <Link
                        href="/outgoing-letters"
                        className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
                    >
                        Kembali
                    </Link>
                </div>
            }
        >
            <Head title={letter.letter_number} />

            <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                    <div className="mb-4 flex flex-wrap gap-2">
                        <Badge variant="blue">
                            {letter.manuscript_type?.name}
                        </Badge>
                        <Badge variant="slate">
                            {letter.letter_level?.name}
                        </Badge>
                        <Badge variant="indigo">
                            {letter.classification?.code}
                        </Badge>
                    </div>
                    <dl className="grid gap-4 text-sm sm:grid-cols-2">
                        <div>
                            <dt className="text-xs text-slate-500">
                                Nomor Surat
                            </dt>
                            <dd className="font-mono font-bold text-blue-800">
                                {letter.letter_number}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs text-slate-500">
                                Tanggal Surat
                            </dt>
                            <dd className="font-medium text-slate-900">
                                {letter.letter_date}
                            </dd>
                        </div>
                        <div className="sm:col-span-2">
                            <dt className="text-xs text-slate-500">Tujuan</dt>
                            <dd className="font-medium text-slate-900">
                                {letter.recipient}
                            </dd>
                        </div>
                        <div className="sm:col-span-2">
                            <dt className="text-xs text-slate-500">Perihal</dt>
                            <dd className="font-medium text-slate-900">
                                {letter.subject}
                            </dd>
                        </div>
                        <div className="sm:col-span-2">
                            <dt className="text-xs text-slate-500">
                                Klasifikasi Arsip
                            </dt>
                            <dd className="font-medium text-slate-900">
                                {letter.classification?.code} —{' '}
                                {letter.classification?.name}
                            </dd>
                        </div>
                        <div className="sm:col-span-2">
                            <dt className="text-xs text-slate-500">Catatan</dt>
                            <dd className="text-slate-700">
                                {letter.notes ?? '-'}
                            </dd>
                        </div>
                    </dl>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                    <div className="mb-3 flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-slate-900">
                            Lampiran Surat Keluar
                        </h3>
                        {letter.file_path && (
                            <a
                                href={`/outgoing-letters/${letter.id}/preview`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-xs font-semibold text-blue-700 hover:underline"
                            >
                                Buka / Unduh File
                            </a>
                        )}
                    </div>
                    {letter.file_path ? (
                        <iframe
                            src={`/outgoing-letters/${letter.id}/preview`}
                            title="Lampiran Surat Keluar"
                            className="h-[480px] w-full rounded-xl border border-slate-200"
                        />
                    ) : (
                        <div className="flex h-64 items-center justify-center rounded-xl bg-slate-50 text-xs text-slate-500">
                            Belum ada file lampiran diunggah.
                        </div>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
