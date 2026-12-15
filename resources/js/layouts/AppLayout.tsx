import { Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { ConfirmModal } from '@/components/ConfirmModal';
import {
    IconArrowLeft,
    IconBell,
    IconDashboard,
    IconFileCheck,
    IconFolder,
    IconInbox,
    IconLogout,
    IconMenu,
    IconSend,
    IconSettings,
    IconShield,
    IconSparkles,
    IconUsers,
} from '@/components/Icons';
import { cn } from '@/lib/utils';
import { tanyaAiHiddenRoles } from '@/lib/menuPolicy';
import type { SharedPageProps } from '@/types';

type NavItem = {
    label: string;
    href: string;
    permission?: string;
    icon: React.ComponentType<{ className?: string }>;
    matchPrefix: string;
    /** Sembunyikan item ini untuk peran tertentu (mis. kepala biro). */
    hideRoles?: string[];
};

type NavGroup = {
    title: string;
    items: NavItem[];
};

const navGroups: NavGroup[] = [
    {
        title: 'Utama',
        items: [
            {
                label: 'Dashboard',
                href: '/dashboard',
                permission: 'dashboard.view',
                icon: IconDashboard,
                matchPrefix: '/dashboard',
            },
        ],
    },
    {
        title: 'Tindak Lanjut',
        items: [
            {
                label: 'Disposisi',
                href: '/dispositions',
                permission: 'dispositions.view',
                icon: IconFileCheck,
                matchPrefix: '/dispositions',
            },
        ],
    },
    {
        title: 'Persuratan',
        items: [
            {
                label: 'Surat Masuk',
                href: '/incoming-letters',
                permission: 'incoming_letters.view',
                icon: IconInbox,
                matchPrefix: '/incoming-letters',
                hideRoles: ['kepala_biro', 'ketua_tim', 'pegawai'],
            },
            {
                label: 'Surat Keluar',
                href: '/outgoing-letters',
                permission: 'outgoing_letters.view',
                icon: IconSend,
                matchPrefix: '/outgoing-letters',
                hideRoles: ['kepala_biro', 'ketua_tim', 'pegawai'],
            },
        ],
    },
    {
        title: 'AI',
        items: [
            {
                label: 'Tanya AI',
                href: '/ai-assistant',
                permission: 'ai_assistant.use',
                icon: IconSparkles,
                matchPrefix: '/ai-assistant',
                hideRoles: tanyaAiHiddenRoles,
            },
        ],
    },
    {
        title: 'Master Data',
        items: [
            {
                label: 'Klasifikasi Arsip',
                href: '/master/classifications',
                permission: 'master.view',
                icon: IconFolder,
                matchPrefix: '/master/classifications',
            },
            {
                label: 'Jenis Naskah',
                href: '/master/manuscript-types',
                permission: 'master.view',
                icon: IconFolder,
                matchPrefix: '/master/manuscript-types',
            },
            {
                label: 'Tingkatan Surat',
                href: '/master/letter-levels',
                permission: 'master.view',
                icon: IconFolder,
                matchPrefix: '/master/letter-levels',
            },
            {
                label: 'Pengirim',
                href: '/master/senders',
                permission: 'master.view',
                icon: IconFolder,
                matchPrefix: '/master/senders',
            },
            {
                label: 'Data Pegawai',
                href: '/master/employees',
                permission: 'master.view',
                icon: IconUsers,
                matchPrefix: '/master/employees',
            },
        ],
    },
    {
        title: 'Administrasi',
        items: [
            {
                label: 'Manajemen Pengguna',
                href: '/admin/users',
                permission: 'users.manage',
                icon: IconUsers,
                matchPrefix: '/admin/users',
            },
            {
                label: 'Role & Permission',
                href: '/admin/roles',
                permission: 'roles.manage',
                icon: IconShield,
                matchPrefix: '/admin/roles',
            },
            {
                label: 'Activity Log',
                href: '/admin/activity-logs',
                permission: 'activity_logs.view',
                icon: IconFileCheck,
                matchPrefix: '/admin/activity-logs',
            },
            {
                label: 'Konfigurasi Sistem',
                href: '/admin/settings',
                permission: 'settings.manage',
                icon: IconSettings,
                matchPrefix: '/admin/settings',
            },
        ],
    },
];

/**
 * Urutan kelompok menu mengikuti alur tiap peran. Peran yang tidak terdaftar
 * (mis. Super Admin) memakai urutan bawaan di atas.
 */
const groupOrderByRole: Record<string, string[]> = {
    sekretaris: [
        'Utama',
        'Persuratan',
        'Tindak Lanjut',
        'AI',
        'Master Data',
        'Administrasi',
    ],
    kepala_biro: [
        'Utama',
        'Tindak Lanjut',
        'Persuratan',
        'AI',
        'Master Data',
        'Administrasi',
    ],
    ketua_tim: ['Utama', 'Tindak Lanjut', 'Persuratan', 'AI'],
    pegawai: ['Utama', 'Tindak Lanjut', 'Persuratan', 'AI'],
};

export default function AppLayout({
    title,
    subtitle,
    backHref,
    actions,
    children,
}: {
    title: string;
    subtitle?: string;
    backHref?: string;
    actions?: React.ReactNode;
    children: React.ReactNode;
}) {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [showLogoutModal, setShowLogoutModal] = useState(false);
    const [loggingOut, setLoggingOut] = useState(false);
    const { url, props } = usePage<SharedPageProps>();
    const { auth, flash, notifications } = props;
    const permissions = new Set(auth.permissions ?? []);
    const user = auth.user;
    const unreadCount = notifications?.unread_count ?? 0;
    const impersonation = auth.impersonation;
    const canSwitchRole = (impersonation?.roles?.length ?? 0) > 0;
    const isImpersonating = impersonation?.active === true;
    const impersonatedRoleId = impersonation?.role?.id ?? null;

    const effectiveRoleSlug =
        impersonation?.role?.slug ?? user?.roles?.[0]?.slug ?? '';
    const roleGroupOrder = groupOrderByRole[effectiveRoleSlug];
    const orderedNavGroups = roleGroupOrder
        ? [...navGroups].sort((a, b) => {
              const indexA = roleGroupOrder.indexOf(a.title);
              const indexB = roleGroupOrder.indexOf(b.title);
              return (
                  (indexA === -1 ? Number.MAX_SAFE_INTEGER : indexA) -
                  (indexB === -1 ? Number.MAX_SAFE_INTEGER : indexB)
              );
          })
        : navGroups;

    const can = (permission?: string): boolean => {
        if (!permission) {
            return true;
        }
        return permissions.has(permission);
    };

    function handleRoleSwitch(event: React.ChangeEvent<HTMLSelectElement>) {
        const value = event.target.value;

        if (value === '') {
            if (isImpersonating) {
                router.post('/impersonate/stop', {}, { preserveScroll: true });
            }
            return;
        }

        router.post(`/impersonate/${value}`, {}, { preserveScroll: true });
    }

    function handleBack() {
        if (typeof window !== 'undefined' && window.history.length > 1) {
            window.history.back();
            return;
        }

        router.visit('/dashboard');
    }

    function handleConfirmLogout() {
        setLoggingOut(true);
        router.post(
            '/logout',
            {},
            {
                onFinish: () => {
                    setLoggingOut(false);
                    setShowLogoutModal(false);
                },
            },
        );
    }

    const primaryRole = user?.roles?.[0]?.name ?? 'Pengguna';
    const displayRole = impersonation?.role?.name ?? primaryRole;

    return (
        <div className="flex min-h-screen bg-slate-50 text-slate-900 print:block print:bg-white">
            {sidebarOpen && (
                <div
                    className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden print:hidden"
                    onClick={() => setSidebarOpen(false)}
                />
            )}

            <aside
                className={cn(
                    'fixed inset-y-0 left-0 z-40 flex w-68 flex-col bg-gradient-to-b from-[#0C244B] via-[#103268] to-[#153E7E] text-white shadow-xl transition-transform duration-200 lg:static lg:translate-x-0 print:hidden',
                    sidebarOpen ? 'translate-x-0' : '-translate-x-full',
                )}
            >
                <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/95 p-1.5 shadow-xs">
                        <img
                            src="/images/logo.png"
                            alt="Logo ARSIFY AI"
                            className="h-full w-full object-contain"
                        />
                    </div>
                    <div className="min-w-0">
                        <p className="text-base font-bold tracking-tight text-white">
                            Badan Pusat Statistik
                        </p>
                        <p className="truncate text-[11px] text-blue-200/80">
                            Biro Sumber Daya Manusia
                        </p>
                    </div>
                </div>

                {user && (
                    <div className="space-y-2 border-b border-white/10 px-3 py-3">
                        <Link
                            href="/profile"
                            className="flex items-center gap-3 rounded-xl px-2 py-1.5 text-left transition hover:bg-white/10"
                        >
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-400/20 text-xs font-bold text-blue-100 ring-1 ring-white/20">
                                {user.name.slice(0, 2).toUpperCase()}
                            </div>
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium text-white">
                                    {user.name}
                                </p>
                                <p className="truncate text-[11px] text-blue-200/80">
                                    {displayRole}
                                </p>
                            </div>
                        </Link>

                        {canSwitchRole && (
                            <div
                                className={cn(
                                    'rounded-xl bg-white/5 p-2.5 transition',
                                    isImpersonating &&
                                        'bg-yellow-300/25 shadow-[0_0_22px_rgba(250,204,21,0.75)] ring-2 ring-yellow-300',
                                )}
                            >
                                <label
                                    htmlFor="role-switch"
                                    className={cn(
                                        'mb-1 block text-[11px] font-semibold tracking-wider uppercase',
                                        isImpersonating
                                            ? 'text-yellow-200'
                                            : 'text-blue-200/70',
                                    )}
                                >
                                    Lihat sebagai peran
                                </label>
                                <select
                                    id="role-switch"
                                    value={
                                        impersonatedRoleId
                                            ? String(impersonatedRoleId)
                                            : ''
                                    }
                                    onChange={handleRoleSwitch}
                                    className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-900 outline-none focus:ring-2 focus:ring-blue-400/60"
                                >
                                    <option value="">Super Admin (saya)</option>
                                    {impersonation?.roles?.map((role) => (
                                        <option key={role.id} value={role.id}>
                                            {role.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}
                    </div>
                )}

                <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
                    {orderedNavGroups.map((group) => {
                        const visibleItems = group.items.filter(
                            (item) =>
                                can(item.permission) &&
                                !item.hideRoles?.includes(effectiveRoleSlug),
                        );
                        if (visibleItems.length === 0) {
                            return null;
                        }

                        return (
                            <div key={group.title}>
                                <p className="mb-1.5 px-3 text-[11px] font-semibold tracking-wider text-blue-200/60 uppercase">
                                    {group.title}
                                </p>
                                <div className="space-y-1">
                                    {visibleItems.map((item) => {
                                        const Icon = item.icon;
                                        const active =
                                            url === item.matchPrefix ||
                                            url.startsWith(
                                                item.matchPrefix + '/',
                                            ) ||
                                            url.startsWith(
                                                item.matchPrefix + '?',
                                            );

                                        return (
                                            <Link
                                                key={item.href}
                                                href={item.href}
                                                onClick={() =>
                                                    setSidebarOpen(false)
                                                }
                                                className={cn(
                                                    'flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition',
                                                    active
                                                        ? 'bg-white/15 text-white shadow-sm ring-1 ring-white/20'
                                                        : 'text-blue-100/80 hover:bg-white/10 hover:text-white',
                                                )}
                                            >
                                                <Icon className="h-4 w-4 shrink-0" />
                                                <span className="truncate">
                                                    {item.label}
                                                </span>
                                            </Link>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    })}
                </nav>

                {user && (
                    <div className="border-t border-white/10 p-3">
                        <button
                            type="button"
                            onClick={() => setShowLogoutModal(true)}
                            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-blue-200 transition hover:bg-rose-500/20 hover:text-white"
                        >
                            <IconLogout className="h-4 w-4" />
                            <span>Keluar</span>
                        </button>
                    </div>
                )}
            </aside>

            <div className="flex min-w-0 flex-1 flex-col">
                {isImpersonating && (
                    <div className="bg-white px-3 pt-3 sm:px-4 sm:pt-4 print:hidden">
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-yellow-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 shadow-[0_0_16px_rgba(250,204,21,0.55)] ring-1 ring-yellow-200">
                            <span className="flex items-center gap-2">
                                <span className="inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-yellow-500" />
                                <span>
                                    Melihat sebagai{' '}
                                    <strong>{impersonation?.role?.name}</strong>{' '}
                                    — menu dan izin mengikuti peran ini.
                                </span>
                            </span>
                            <button
                                type="button"
                                onClick={() =>
                                    router.post(
                                        '/impersonate/stop',
                                        {},
                                        { preserveScroll: true },
                                    )
                                }
                                className="rounded-lg bg-[#153E7E] px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#0C244B]"
                            >
                                Kembali ke Super Admin
                            </button>
                        </div>
                    </div>
                )}
                <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 py-3.5 backdrop-blur sm:px-6 print:hidden">
                    <div className="flex min-w-0 items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setSidebarOpen(true)}
                            className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
                            aria-label="Buka menu navigasi"
                        >
                            <IconMenu className="h-5 w-5" />
                        </button>
                        {backHref ? (
                            <Link
                                href={backHref}
                                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 hover:text-slate-900"
                                title="Kembali"
                                aria-label="Kembali"
                            >
                                <IconArrowLeft className="h-4 w-4" />
                                <span className="hidden sm:inline">
                                    Kembali
                                </span>
                            </Link>
                        ) : (
                            <button
                                type="button"
                                onClick={handleBack}
                                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 hover:text-slate-900"
                                title="Kembali"
                                aria-label="Kembali"
                            >
                                <IconArrowLeft className="h-4 w-4" />
                                <span className="hidden sm:inline">
                                    Kembali
                                </span>
                            </button>
                        )}
                        <div className="min-w-0">
                            <h1 className="truncate text-lg font-bold text-slate-900 sm:text-xl">
                                {title}
                            </h1>
                            {subtitle && (
                                <p className="truncate text-xs text-slate-500 sm:text-sm">
                                    {subtitle}
                                </p>
                            )}
                        </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                        <Link
                            href="/notifications"
                            className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-600 shadow-xs transition hover:bg-slate-50 hover:text-slate-900"
                            title="Notifikasi"
                            aria-label="Notifikasi"
                        >
                            <IconBell className="h-5 w-5" />
                            {unreadCount > 0 && (
                                <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                                    {unreadCount > 9 ? '9+' : unreadCount}
                                </span>
                            )}
                        </Link>
                        {actions}
                    </div>
                </header>

                <main className="flex-1 p-4 sm:p-6 print:p-0">
                    {flash?.success && (
                        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 print:hidden">
                            {flash.success}
                        </div>
                    )}
                    {flash?.error && (
                        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 print:hidden">
                            {flash.error}
                        </div>
                    )}

                    {children}
                </main>
            </div>

            <ConfirmModal
                open={showLogoutModal}
                title="Konfirmasi Keluar"
                itemName={user ? `${user.name} (${primaryRole})` : null}
                description="Apakah Anda yakin ingin keluar dari aplikasi? Anda harus login kembali untuk mengakses sistem."
                confirmLabel="Ya, Keluar"
                processingLabel="Keluar..."
                processing={loggingOut}
                onConfirm={handleConfirmLogout}
                onClose={() => setShowLogoutModal(false)}
                icon={<IconLogout className="h-5 w-5" />}
            />
        </div>
    );
}
