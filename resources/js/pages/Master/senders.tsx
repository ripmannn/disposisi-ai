import { Head, usePage } from '@inertiajs/react';
import { Pagination } from '@/components/Pagination';
import { SendersManager } from '@/components/SendersManager';
import AppLayout from '@/layouts/AppLayout';
import type { Paginated, Sender, SharedPageProps } from '@/types';

export default function Senders({ senders }: { senders: Paginated<Sender> }) {
    const { auth } = usePage<SharedPageProps>().props;

    return (
        <AppLayout
            title="Pengirim"
            subtitle="Daftar singkatan & nama divisi pengirim (asal) surat"
        >
            <Head title="Pengirim" />
            <SendersManager
                senders={senders.data}
                canManage={auth.permissions.includes('master.manage')}
            />
            <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                <Pagination
                    links={senders.links}
                    from={senders.from}
                    to={senders.to}
                    total={senders.total}
                />
            </div>
        </AppLayout>
    );
}
