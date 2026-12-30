import { Headphones, Megaphone, ShieldCheck } from 'lucide-react'
import { staffRoleLabels, type StaffRole } from '../domain/staffRoles'

export const staffRoleOptions = {
  ADMIN: { label: staffRoleLabels.ADMIN, Icon: ShieldCheck },
  MARKETING: { label: staffRoleLabels.MARKETING, Icon: Megaphone },
  SUPPORT: { label: staffRoleLabels.SUPPORT, Icon: Headphones },
} satisfies Record<StaffRole, { label: string; Icon: typeof ShieldCheck }>
