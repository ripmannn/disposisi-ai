import { Head, usePage } from '@inertiajs/react';
import { SendersManager } from '@/components/SendersManager';
import AppLayout from '@/layouts/AppLayout';
import type { Sender, SharedPageProps } from '@/types';

export default function Senders({ senders }: { senders: Sender[] }) {
    const { auth } = usePage<SharedPageProps>().props;

    return (
        <AppLayout
            title="Pengirim"
            subtitle="Daftar singkatan & nama divisi pengirim (asal) surat"
        >
            <Head title="Pengirim" />
            <SendersManager
                senders={senders}
                canManage={auth.permissions.includes('master.manage')}
            />
        </AppLayout>
    );
}
