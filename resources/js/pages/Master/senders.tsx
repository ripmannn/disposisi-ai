import { Head, usePage } from '@inertiajs/react';
import { EmptyState } from '@/components/EmptyState';
import { Pagination } from '@/components/Pagination';
import { SearchInput } from '@/components/SearchInput';
import { SendersManager } from '@/components/SendersManager';
import AppLayout from '@/layouts/AppLayout';
import { useDebouncedSearch } from '@/lib/useDebouncedSearch';
import type { Paginated, Sender, SharedPageProps } from '@/types';

export default function Senders({
    senders,
    filters,
}: {
    senders: Paginated<Sender>;
    filters: { search: string };
}) {
    const { auth } = usePage<SharedPageProps>().props;
    const { search, onSearchChange, submitSearch, clearSearch } =
        useDebouncedSearch('/master/senders', filters.search);

    return (
        <AppLayout
            title="Pengirim"
            subtitle="Daftar singkatan & nama divisi pengirim (asal) surat"
        >
            <Head title="Pengirim" />
            <SearchInput
                value={search}
                onChange={onSearchChange}
                onSubmit={submitSearch}
                onClear={clearSearch}
                placeholder="Cari singkatan atau nama divisi..."
                className="mb-4 sm:max-w-md"
            />
            <SendersManager
                senders={senders.data}
                canManage={auth.permissions.includes('master.manage')}
                emptyState={
                    filters.search ? (
                        <EmptyState filtered onResetFilters={clearSearch} />
                    ) : undefined
                }
            />
            <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs empty:hidden">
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
