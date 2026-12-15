// Kebijakan menu yang dipakai lintas halaman (mis. tombol "Tanya AI" di dashboard
// harus konsisten dengan item menu di AppLayout).

/** Peran yang tidak melihat menu/fitur Tanya AI. */
export const tanyaAiHiddenRoles = [
    'kepala_biro',
    'ketua_tim',
    'sekretaris',
    'pegawai',
];

export function isTanyaAiHidden(roleSlug: string): boolean {
    return tanyaAiHiddenRoles.includes(roleSlug);
}
