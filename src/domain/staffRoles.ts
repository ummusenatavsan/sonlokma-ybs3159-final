export const staffRoles = ['ADMIN', 'MARKETING', 'SUPPORT'] as const
export type StaffRole = typeof staffRoles[number]
export const staffRoleLabels = { ADMIN:'Yönetici', MARKETING:'Pazarlama', SUPPORT:'Müşteri Hizmetleri' } as const
