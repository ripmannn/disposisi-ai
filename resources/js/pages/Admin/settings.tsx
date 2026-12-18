import { Head, useForm } from '@inertiajs/react';
import { UnsavedGuard } from '@/lib/confirm';
import { SelectMenu } from '@/components/SelectMenu';
import { ConfirmForm } from '@/components/ConfirmForm';
import AppLayout from '@/layouts/AppLayout';

type SettingItem = {
    id: number;
    key: string;
    value: string | null;
    group: string;
    type: string;
    label: string;
};

export default function AdminSettings({
    settings,
}: {
    settings: SettingItem[];
}) {
    const form = useForm({
        settings: settings.map((s) => ({
            key: s.key,
            value: s.value ?? '',
            label: s.label,
            group: s.group,
            type: s.type,
        })),
    });

    function updateSetting(index: number, value: string) {
        const next = [...form.data.settings];
        next[index] = { ...next[index], value };
        form.setData('settings', next);
    }

    function submit(e: React.FormEvent) {
        e.preventDefault();
        form.put('/admin/settings');
    }

    return (
        <AppLayout
            title="Konfigurasi Sistem"
            subtitle="Pengaturan instansi, format nomor surat, template disposisi, dan kebijakan AI"
        >
            <Head title="Konfigurasi Sistem" />
            <UnsavedGuard dirty={form.isDirty} />

            <ConfirmForm
                onConfirm={submit}
                className="max-w-3xl space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6"
            >
                {form.data.settings.map((item, idx) => (
                    <div
                        key={item.key}
                        className="border-b border-slate-100 pb-4 last:border-none last:pb-0"
                    >
                        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
                            <label
                                htmlFor={`setting-${item.key}`}
                                className="text-sm font-semibold text-slate-900"
                            >
                                {item.label}
                            </label>
                            <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] break-all text-slate-600">
                                {item.key}
                            </span>
                        </div>

                        {item.type === 'boolean' ? (
                            <SelectMenu
                                value={item.value}
                                onChange={(value) => updateSetting(idx, value)}
                                className="w-full"
                                options={[
                                    { value: '1', label: 'Aktif (Ya)' },
                                    { value: '0', label: 'Nonaktif (Tidak)' },
                                ]}
                            />
                        ) : (
                            <input
                                id={`setting-${item.key}`}
                                type={
                                    item.type === 'integer' ? 'number' : 'text'
                                }
                                value={item.value}
                                onChange={(e) =>
                                    updateSetting(idx, e.target.value)
                                }
                                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm sm:min-h-10"
                            />
                        )}
                    </div>
                ))}

                <div className="pt-2">
                    <button
                        type="submit"
                        disabled={form.processing}
                        className="min-h-11 w-full rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 sm:w-auto"
                    >
                        {form.processing
                            ? 'Menyimpan...'
                            : 'Simpan Konfigurasi'}
                    </button>
                </div>
            </ConfirmForm>
        </AppLayout>
    );
}
