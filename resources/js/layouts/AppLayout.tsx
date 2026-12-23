import { Link, router, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { ConfirmModal } from '@/components/ConfirmModal';
import { PushToggle } from '@/components/PushToggle';
import { SelectMenu } from '@/components/SelectMenu';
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
import { formatDateTime } from '@/lib/format';
import { ToastHost } from '@/lib/toast';
import { ConfirmHost } from '@/lib/confirm';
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

/**
 * Label untuk breadcrumb otomatis (berdasarkan segmen URL).
 */
const breadcrumbLabels: Record<string, string> = {
    dashboard: 'Dashboard',
    'incoming-letters': 'Surat Masuk',
    'outgoing-letters': 'Surat Keluar',
    dispositions: 'Disposisi',
    events: 'Jadwal Kegiatan',
    'ai-assistant': 'Tanya AI',
    master: 'Master Data',
    classifications: 'Klasifikasi Arsip',
    'manuscript-types': 'Jenis Naskah',
    'letter-levels': 'Tingkatan Surat',
    senders: 'Pengirim',
    employees: 'Data Pegawai',
    admin: 'Administrasi',
    users: 'Manajemen Pengguna',
    roles: 'Role & Permission',
    'activity-logs': 'Activity Log',
    settings: 'Konfigurasi Sistem',
    profile: 'Profil',
    notifications: 'Notifikasi',
};

function buildBreadcrumbs(url: string): { label: string; href: string }[] {
    const path = url.split('?')[0];
    const segments = path.split('/').filter(Boolean);

    let href = '';

    return segments.map((segment) => {
        href += `/${segment}`;

        const label =
            breadcrumbLabels[segment] ??
            (/^\d+$/.test(segment) ? 'Detail' : segment);

        return { label, href };
    });
}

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
    const [showNotifications, setShowNotifications] = useState(false);

    useEffect(() => {
        if (!sidebarOpen) {
            return;
        }

        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === 'Escape') {
                setSidebarOpen(false);
            }
        }

        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [sidebarOpen]);
    const { url, props, flash } = usePage<SharedPageProps>();
    const { auth, notifications } = props;
    const permissions = new Set(auth.permissions ?? []);
    const user = auth.user;
    const unreadCount = notifications?.unread_count ?? 0;
    const recentNotifications = notifications?.recent ?? [];
    const breadcrumbs = buildBreadcrumbs(url);
    const impersonation = auth.impersonation;
    const canSwitchRole = (impersonation?.roles?.length ?? 0) > 0;
    const isImpersonating = impersonation?.active === true;
    const impersonatedRoleId = impersonation?.role?.id ?? null;

    // Flash dari server dipakai untuk membuka dropdown bel setelah login
    // (pesan sukses/gagal ditangani sekali di `app.tsx` sebagai toast).
    useEffect(() => {
        if (flash?.open_notifications) {
            setShowNotifications(true);
        }
    }, [flash]);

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

    function handleRoleSwitch(value: string) {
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
        <div className="flex min-h-dvh bg-slate-50 text-slate-900 print:block print:bg-white">
            <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-blue-700 focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
            >
                Langsung ke konten utama
            </a>

            {sidebarOpen && (
                <div
                    className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden print:hidden"
                    onClick={() => setSidebarOpen(false)}
                    aria-hidden="true"
                />
            )}

            <aside
                id="app-sidebar"
                aria-label="Navigasi utama"
                className={cn(
                    'fixed inset-y-0 left-0 z-40 flex w-72 max-w-[85vw] flex-col bg-gradient-to-b from-[#0C244B] via-[#103268] to-[#153E7E] text-white shadow-xl transition-transform duration-200 lg:static lg:w-68 lg:max-w-none lg:translate-x-0 print:hidden',
                    sidebarOpen ? 'translate-x-0' : '-translate-x-full',
                )}
            >
                <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3.5 sm:px-5 sm:py-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/95 p-1.5 shadow-xs">
                        <img
                            src="/images/logo.png"
                            alt="Logo ARSIFY AI"
                            width={32}
                            height={32}
                            className="h-full w-full object-contain"
                        />
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-base font-bold tracking-tight text-white">
                            Badan Pusat Statistik
                        </p>
                        <p className="truncate text-[11px] text-blue-200/80">
                            Biro Sumber Daya Manusia
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setSidebarOpen(false)}
                        aria-label="Tutup menu navigasi"
                        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-blue-100 transition hover:bg-white/10 hover:text-white lg:hidden"
                    >
                        <X className="h-5 w-5" aria-hidden="true" />
                    </button>
                </div>

                {user && (
                    <div className="space-y-2 border-b border-white/10 px-3 py-3">
                        <Link
                            href="/profile"
                            onClick={() => setSidebarOpen(false)}
                            className="flex min-h-11 items-center gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-white/10"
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
                            <div className="rounded-xl bg-white/5 p-2.5">
                                <label className="mb-1 block text-[11px] font-semibold tracking-wider text-blue-200/70 uppercase">
                                    Lihat sebagai peran
                                </label>
                                <SelectMenu
                                    value={
                                        impersonatedRoleId
                                            ? String(impersonatedRoleId)
                                            : ''
                                    }
                                    onChange={handleRoleSwitch}
                                    placeholder="Super Admin (saya)"
                                    className="w-full [&_button]:py-1.5 [&_button]:text-xs"
                                    options={[
                                        {
                                            value: '',
                                            label: 'Super Admin (saya)',
                                        },
                                        ...(impersonation?.roles ?? []).map(
                                            (role) => ({
                                                value: String(role.id),
                                                label: role.name,
                                            }),
                                        ),
                                    ]}
                                />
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
                                                // Muat halaman saat kursor
                                                // diarahkan, agar pindah menu
                                                // terasa instan.
                                                prefetch={
                                                    item.href !==
                                                    '/notifications'
                                                }
                                                aria-current={
                                                    active ? 'page' : undefined
                                                }
                                                onClick={() =>
                                                    setSidebarOpen(false)
                                                }
                                                className={cn(
                                                    'flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition',
                                                    active
                                                        ? 'bg-white/15 text-white shadow-sm ring-1 ring-white/20'
                                                        : 'text-blue-100/85 hover:bg-white/10 hover:text-white',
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
                            className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-blue-100 transition hover:bg-rose-500/20 hover:text-white"
                        >
                            <IconLogout
                                className="h-4 w-4"
                                aria-hidden="true"
                            />
                            <span>Keluar</span>
                        </button>
                    </div>
                )}
            </aside>

            <div className="flex min-w-0 flex-1 flex-col bg-slate-50">
                <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-x-3 gap-y-2.5 border-b border-slate-200 bg-white/95 px-3 py-2.5 backdrop-blur sm:flex-nowrap sm:gap-4 sm:px-6 sm:py-3.5 print:hidden">
                    <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
                        <button
                            type="button"
                            onClick={() => setSidebarOpen(true)}
                            aria-expanded={sidebarOpen}
                            aria-controls="app-sidebar"
                            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden"
                            aria-label="Buka menu navigasi"
                        >
                            <IconMenu className="h-5 w-5" aria-hidden="true" />
                        </button>
                        {backHref ? (
                            <Link
                                href={backHref}
                                className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 hover:text-slate-900 sm:h-10"
                                title="Kembali"
                                aria-label="Kembali"
                            >
                                <IconArrowLeft
                                    className="h-4 w-4"
                                    aria-hidden="true"
                                />
                                <span className="hidden sm:inline">
                                    Kembali
                                </span>
                            </Link>
                        ) : url.split('?')[0] !== '/dashboard' ? (
                            <button
                                type="button"
                                onClick={handleBack}
                                className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 hover:text-slate-900 sm:h-10"
                                title="Kembali"
                                aria-label="Kembali"
                            >
                                <IconArrowLeft
                                    className="h-4 w-4"
                                    aria-hidden="true"
                                />
                                <span className="hidden sm:inline">
                                    Kembali
                                </span>
                            </button>
                        ) : null}
                        <div className="min-w-0 flex-1">
                            {breadcrumbs.length > 1 && (
                                <nav
                                    aria-label="Breadcrumb"
                                    className="hidden items-center gap-1 text-[11px] text-slate-400 sm:flex"
                                >
                                    {breadcrumbs.map((crumb, index) => (
                                        <span
                                            key={crumb.href}
                                            className="flex items-center gap-1"
                                        >
                                            {index > 0 && <span>/</span>}
                                            {index ===
                                            breadcrumbs.length - 1 ? (
                                                <span className="font-medium text-slate-600">
                                                    {crumb.label}
                                                </span>
                                            ) : (
                                                <Link
                                                    href={crumb.href}
                                                    className="transition hover:text-slate-600 hover:underline"
                                                >
                                                    {crumb.label}
                                                </Link>
                                            )}
                                        </span>
                                    ))}
                                </nav>
                            )}
                            <h1 className="truncate text-base font-bold text-slate-900 sm:text-xl">
                                {title}
                            </h1>
                            {subtitle && (
                                <p className="truncate text-xs text-slate-500 sm:text-sm">
                                    {subtitle}
                                </p>
                            )}
                        </div>
                    </div>
                    <div className="shrink-0 sm:order-2">
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() =>
                                    setShowNotifications((value) => !value)
                                }
                                className="relative inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:bg-slate-50 hover:text-slate-900 sm:h-10 sm:w-10"
                                title="Notifikasi"
                                aria-label="Notifikasi"
                                aria-expanded={showNotifications}
                            >
                                <IconBell
                                    className="h-5 w-5"
                                    aria-hidden="true"
                                />
                                {unreadCount > 0 && (
                                    <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                                        {unreadCount > 9 ? '9+' : unreadCount}
                                    </span>
                                )}
                            </button>

                            {showNotifications && (
                                <>
                                    <div
                                        className="fixed inset-0 z-30"
                                        onClick={() =>
                                            setShowNotifications(false)
                                        }
                                    />
                                    <div className="absolute right-0 z-40 mt-2 w-[min(90vw,22rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                                        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                                            <p className="text-sm font-semibold text-slate-900">
                                                Notifikasi
                                            </p>
                                            <Link
                                                href="/notifications"
                                                onClick={() =>
                                                    setShowNotifications(false)
                                                }
                                                className="text-xs font-semibold text-blue-700 hover:underline"
                                            >
                                                Lihat semua
                                            </Link>
                                        </div>
                                        <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
                                            {recentNotifications.length ===
                                            0 ? (
                                                <p className="px-4 py-6 text-center text-xs text-slate-500">
                                                    Belum ada notifikasi.
                                                </p>
                                            ) : (
                                                recentNotifications.map(
                                                    (notification) => (
                                                        <Link
                                                            key={
                                                                notification.id
                                                            }
                                                            href={
                                                                notification.url ??
                                                                '/notifications'
                                                            }
                                                            onClick={() =>
                                                                setShowNotifications(
                                                                    false,
                                                                )
                                                            }
                                                            className={cn(
                                                                'block px-4 py-3 transition hover:bg-slate-50',
                                                                !notification.read &&
                                                                    'bg-blue-50/50',
                                                            )}
                                                        >
                                                            <p className="text-sm font-medium text-slate-900">
                                                                {
                                                                    notification.title
                                                                }
                                                            </p>
                                                            <p className="mt-0.5 text-xs text-slate-600">
                                                                {
                                                                    notification.message
                                                                }
                                                            </p>
                                                            {notification.created_at && (
                                                                <p className="mt-1 text-[11px] text-slate-400">
                                                                    {formatDateTime(
                                                                        notification.created_at,
                                                                    )}
                                                                </p>
                                                            )}
                                                        </Link>
                                                    ),
                                                )
                                            )}
                                        </div>
                                        <div className="border-t border-slate-100 bg-slate-50 p-2">
                                            <PushToggle />
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setShowNotifications(false);
                                                    router.post(
                                                        '/notifications/read-all',
                                                        {},
                                                        {
                                                            preserveScroll: true,
                                                        },
                                                    );
                                                }}
                                                className="min-h-10 w-full rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
                                            >
                                                Tandai semua dibaca
                                            </button>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                    {actions && (
                        <div className="flex w-full flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5 sm:order-3 sm:w-auto sm:justify-end sm:border-t-0 sm:pt-0">
                            {actions}
                        </div>
                    )}
                </header>

                <main id="main-content" className="flex-1 p-3 sm:p-6 print:p-0">
                    {isImpersonating && (
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 print:hidden">
                            <span>
                                Melihat sebagai{' '}
                                <strong>{impersonation?.role?.name}</strong>:
                                menu dan izin mengikuti peran ini.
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
                                className="min-h-11 rounded-lg bg-[#153E7E] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#0C244B] sm:min-h-9"
                            >
                                Kembali ke Super Admin
                            </button>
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

            <ToastHost />
            <ConfirmHost />
        </div>
    );
}
