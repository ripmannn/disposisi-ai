import { Head, useForm } from '@inertiajs/react';
import { UnsavedGuard } from '@/lib/confirm';
import { useState } from 'react';
import { SelectMenu } from '@/components/SelectMenu';
import { ConfirmForm } from '@/components/ConfirmForm';
import {
    DispositionSheetPreview,
    SheetPreviewFrame,
} from '@/components/DispositionSheetPreview';
import { SearchMultiSelect } from '@/components/SearchMultiSelect';
import { DateField } from '@/components/DateField';
import AppLayout from '@/layouts/AppLayout';
import { cn } from '@/lib/utils';
import type { ForwardRosterOption, IncomingLetter } from '@/types';

type DispositionActionOption = {
    number: number;
    label: string;
};

type TemplateHeader = {
    institution_name: string;
    unit_name: string;
    title: string;
};

export default function DispositionsCreate({
    incomingLetters,
    forwardRoster,
    selectedLetterId,
    dispositionActions,
    templateHeader,
}: {
    incomingLetters: IncomingLetter[];
    forwardRoster: ForwardRosterOption[];
    selectedLetterId: number | null;
    dispositionActions: DispositionActionOption[];
    templateHeader: TemplateHeader;
}) {
    const [showPreview, setShowPreview] = useState(false);

    const form = useForm<{
        incoming_letter_id: string | number;
        instruction: string;
        actions: number[];
        notes: string;
        attachment_info: string;
        due_date: string;
        forward_entry_ids: number[];
    }>({
        incoming_letter_id: selectedLetterId ?? incomingLetters[0]?.id ?? '',
        instruction: '',
        actions: [],
        notes: '',
        attachment_info: '',
        due_date: '',
        forward_entry_ids: [],
    });

    function toggleAction(num: number) {
        const exists = form.data.actions.includes(num);
        form.setData(
            'actions',
            exists
                ? form.data.actions.filter((n) => n !== num)
                : [...form.data.actions, num],
        );
    }

    function submit(e: React.FormEvent) {
        e.preventDefault();
        form.post('/dispositions');
    }

    const rosterOptions = forwardRoster.map((entry) => ({
        value: entry.id,
        label: `${entry.number}. ${entry.division_name}`,
        hint:
            entry.members.length > 0
                ? entry.members.map((m) => m.name).join(', ')
                : undefined,
    }));

    const selectedLetter =
        incomingLetters.find(
            (l) => String(l.id) === String(form.data.incoming_letter_id),
        ) ?? null;

    // Dibuka dari baris tabel disposisi: surat sudah ditentukan & tidak bisa diganti.
    const lockedLetter =
        selectedLetterId !== null
            ? (incomingLetters.find(
                  (l) => String(l.id) === String(selectedLetterId),
              ) ?? null)
            : null;

    const previewRoster = forwardRoster.map((entry) => ({
        ...entry,
        selected: form.data.forward_entry_ids.includes(entry.id),
    }));

    return (
        <AppLayout
            title="Buat Disposisi Baru"
            subtitle="Hanya surat masuk berstatus final yang dapat diteruskan melalui disposisi"
            backHref="/dispositions"
        >
            <Head title="Buat Disposisi" />
            <UnsavedGuard dirty={form.isDirty} />

            <div className="grid gap-5 xl:grid-cols-5">
                <div className="min-w-0 xl:col-span-2">
                    <button
                        type="button"
                        onClick={() => setShowPreview((v) => !v)}
                        aria-expanded={showPreview}
                        className="mb-3 flex min-h-11 w-full items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-xs xl:hidden"
                    >
                        <span>Pratinjau Lembar Disposisi</span>
                        <span className="text-xs text-blue-700">
                            {showPreview ? 'Sembunyikan' : 'Lihat Pratinjau'}
                        </span>
                    </button>
                    <div
                        className={cn(
                            showPreview ? 'block' : 'hidden xl:block',
                            'min-w-0 xl:sticky xl:top-4',
                        )}
                    >
                        <SheetPreviewFrame>
                            <DispositionSheetPreview
                                header={templateHeader}
                                letter={selectedLetter}
                                actions={dispositionActions}
                                selectedActions={form.data.actions}
                                roster={previewRoster}
                                instruction={form.data.instruction}
                                notes={form.data.notes}
                                attachment={form.data.attachment_info}
                                dueDate={form.data.due_date}
                            />
                        </SheetPreviewFrame>
                    </div>
                </div>

                <div className="min-w-0 xl:col-span-3">
                    <ConfirmForm
                        onConfirm={submit}
                        className="min-w-0 space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6"
                    >
                        <div className="min-w-0">
                            <label className="mb-1 block text-xs font-medium text-slate-700">
                                Surat Masuk (Final){' '}
                                <span className="text-rose-500">*</span>
                            </label>
                            {lockedLetter ? (
                                <div
                                    aria-readonly="true"
                                    className="flex min-h-11 w-full cursor-not-allowed items-start gap-2 rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-700"
                                >
                                    <span className="min-w-0 flex-1 break-words">
                                        [{lockedLetter.agenda_number}]{' '}
                                        {lockedLetter.letter_number} -{' '}
                                        {lockedLetter.sender} (
                                        {lockedLetter.subject})
                                    </span>
                                    <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-500 ring-1 ring-slate-200">
                                        Terkunci
                                    </span>
                                </div>
                            ) : (
                                <SelectMenu
                                    value={String(
                                        form.data.incoming_letter_id ?? '',
                                    )}
                                    onChange={(value) =>
                                        form.setData(
                                            'incoming_letter_id',
                                            value,
                                        )
                                    }
                                    placeholder="Pilih surat masuk final"
                                    className="w-full"
                                    wrapSelected
                                    options={
                                        incomingLetters.length === 0
                                            ? [
                                                  {
                                                      value: '',
                                                      label: 'Tidak ada surat masuk final',
                                                  },
                                              ]
                                            : incomingLetters.map((l) => ({
                                                  value: String(l.id),
                                                  label: `[${l.agenda_number}] ${l.letter_number} - ${l.sender} (${l.subject})`,
                                              }))
                                    }
                                />
                            )}
                            {form.errors.incoming_letter_id && (
                                <p className="mt-1 text-xs text-rose-600">
                                    {form.errors.incoming_letter_id}
                                </p>
                            )}
                        </div>

                        <div>
                            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                                <span className="block text-xs font-medium text-slate-700">
                                    Pilihan Disposisi (Sesuai Lembar Disposisi
                                    1–20){' '}
                                    <span className="font-normal text-slate-400">
                                        (Opsional)
                                    </span>
                                </span>
                                {form.data.actions.length > 0 && (
                                    <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                                        {form.data.actions.length} dipilih
                                    </span>
                                )}
                            </div>
                            <div className="grid max-h-64 gap-1 overflow-y-auto rounded-xl border border-slate-200 p-2.5 sm:max-h-none sm:grid-cols-2 sm:overflow-visible sm:p-3">
                                {dispositionActions.map((act) => (
                                    <label
                                        key={act.number}
                                        className="flex min-h-11 items-center gap-2.5 rounded-lg px-2 py-2 text-xs text-slate-700 hover:bg-slate-50 sm:min-h-8 sm:items-start sm:p-1.5"
                                    >
                                        <input
                                            type="checkbox"
                                            className="h-4 w-4 shrink-0 sm:mt-0.5"
                                            checked={form.data.actions.includes(
                                                act.number,
                                            )}
                                            onChange={() =>
                                                toggleAction(act.number)
                                            }
                                        />
                                        <span>
                                            <span className="font-semibold text-slate-900">
                                                {act.number}.
                                            </span>{' '}
                                            {act.label}
                                        </span>
                                    </label>
                                ))}
                            </div>
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-medium text-slate-700">
                                Diteruskan Kepada (Pilih Minimal 1){' '}
                                <span className="text-rose-500">*</span>
                            </label>
                            <SearchMultiSelect
                                options={rosterOptions}
                                selected={form.data.forward_entry_ids}
                                onChange={(ids) =>
                                    form.setData('forward_entry_ids', ids)
                                }
                                placeholder="Cari divisi atau nama pegawai..."
                                emptyText="Belum ada daftar Diteruskan Kepada. Atur di Manajemen Pengguna."
                                error={form.errors.forward_entry_ids}
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="disposition-instruction"
                                className="mb-1 block text-xs font-medium text-slate-700"
                            >
                                Catatan / Arahan Pimpinan{' '}
                                <span className="font-normal text-slate-400">
                                    (Opsional)
                                </span>
                            </label>
                            <textarea
                                id="disposition-instruction"
                                rows={4}
                                value={form.data.instruction}
                                onChange={(e) =>
                                    form.setData('instruction', e.target.value)
                                }
                                placeholder="Tuliskan catatan atau arahan tindak lanjut..."
                                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                            />
                            {form.errors.instruction && (
                                <p className="mt-1 text-xs text-rose-600">
                                    {form.errors.instruction}
                                </p>
                            )}
                        </div>

                        <div className="grid gap-4 md:grid-cols-3">
                            <div>
                                <span className="mb-1 block text-xs font-medium text-slate-700">
                                    Tgl. Penyelesaian{' '}
                                    <span className="font-normal text-slate-400">
                                        (Opsional)
                                    </span>
                                </span>
                                <DateField
                                    value={form.data.due_date}
                                    onChange={(iso) =>
                                        form.setData('due_date', iso)
                                    }
                                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                />
                            </div>
                            <div>
                                <label
                                    htmlFor="disposition-attachment"
                                    className="mb-1 block text-xs font-medium text-slate-700"
                                >
                                    Lampiran (Opsional)
                                </label>
                                <input
                                    id="disposition-attachment"
                                    type="text"
                                    value={form.data.attachment_info}
                                    onChange={(e) =>
                                        form.setData(
                                            'attachment_info',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Contoh: 1 berkas / 2 lembar"
                                    className="min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm sm:min-h-10"
                                />
                            </div>
                            <div>
                                <label
                                    htmlFor="disposition-notes"
                                    className="mb-1 block text-xs font-medium text-slate-700"
                                >
                                    Catatan Tambahan{' '}
                                    <span className="font-normal text-slate-400">
                                        (Opsional)
                                    </span>
                                </label>
                                <input
                                    id="disposition-notes"
                                    type="text"
                                    value={form.data.notes}
                                    onChange={(e) =>
                                        form.setData('notes', e.target.value)
                                    }
                                    className="min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm sm:min-h-10"
                                />
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs text-slate-500">
                                <span className="text-rose-500">*</span> Wajib
                                diisi
                            </p>
                            <button
                                type="submit"
                                disabled={
                                    form.processing ||
                                    incomingLetters.length === 0
                                }
                                className="min-h-11 w-full rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50 sm:w-auto"
                            >
                                {form.processing
                                    ? 'Menyimpan...'
                                    : 'Simpan Disposisi'}
                            </button>
                        </div>
                    </ConfirmForm>
                </div>
            </div>
        </AppLayout>
    );
}
