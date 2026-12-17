import { Head, useForm } from '@inertiajs/react';
import { UnsavedGuard } from '@/lib/confirm';
import { SelectMenu } from '@/components/SelectMenu';
import { ConfirmForm } from '@/components/ConfirmForm';
import {
    DispositionSheetPreview,
    SheetPreviewFrame,
} from '@/components/DispositionSheetPreview';
import { SearchMultiSelect } from '@/components/SearchMultiSelect';
import { DateField } from '@/components/DateField';
import AppLayout from '@/layouts/AppLayout';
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
                <div className="xl:col-span-2">
                    <div className="xl:sticky xl:top-4">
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

                <div className="xl:col-span-3">
                    <ConfirmForm
                        onConfirm={submit}
                        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
                    >
                        <div>
                            <label className="mb-1 block text-xs font-medium text-slate-700">
                                Surat Masuk (Final){' '}
                                <span className="text-rose-500">*</span>
                            </label>
                            <SelectMenu
                                value={String(
                                    form.data.incoming_letter_id ?? '',
                                )}
                                onChange={(value) =>
                                    form.setData('incoming_letter_id', value)
                                }
                                placeholder="Pilih surat masuk final"
                                className="w-full"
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
                                              label: `[${l.agenda_number}] ${l.letter_number} — ${l.sender} (${l.subject})`,
                                          }))
                                }
                            />
                            {form.errors.incoming_letter_id && (
                                <p className="mt-1 text-xs text-rose-600">
                                    {form.errors.incoming_letter_id}
                                </p>
                            )}
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-medium text-slate-700">
                                Pilihan Disposisi (Sesuai Lembar Disposisi 1–20){' '}
                                <span className="font-normal text-slate-400">
                                    (Opsional)
                                </span>
                            </label>
                            <div className="grid gap-1.5 rounded-xl border border-slate-200 p-3 sm:grid-cols-2">
                                {dispositionActions.map((act) => (
                                    <label
                                        key={act.number}
                                        className="flex items-start gap-2 rounded-lg p-1 text-xs text-slate-700 hover:bg-slate-50"
                                    >
                                        <input
                                            type="checkbox"
                                            className="mt-0.5"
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
                            <label className="mb-1 block text-xs font-medium text-slate-700">
                                Catatan / Arahan Pimpinan{' '}
                                <span className="font-normal text-slate-400">
                                    (Opsional)
                                </span>
                            </label>
                            <textarea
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

                        <div className="grid gap-4 sm:grid-cols-3">
                            <div>
                                <label className="mb-1 block text-xs font-medium text-slate-700">
                                    Tgl. Penyelesaian{' '}
                                    <span className="font-normal text-slate-400">
                                        (Opsional)
                                    </span>
                                </label>
                                <DateField
                                    value={form.data.due_date}
                                    onChange={(iso) =>
                                        form.setData('due_date', iso)
                                    }
                                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                />
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-medium text-slate-700">
                                    Lampiran (Opsional)
                                </label>
                                <input
                                    type="text"
                                    value={form.data.attachment_info}
                                    onChange={(e) =>
                                        form.setData(
                                            'attachment_info',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Contoh: 1 berkas / 2 lembar"
                                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                />
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-medium text-slate-700">
                                    Catatan Tambahan{' '}
                                    <span className="font-normal text-slate-400">
                                        (Opsional)
                                    </span>
                                </label>
                                <input
                                    type="text"
                                    value={form.data.notes}
                                    onChange={(e) =>
                                        form.setData('notes', e.target.value)
                                    }
                                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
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
                                className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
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
