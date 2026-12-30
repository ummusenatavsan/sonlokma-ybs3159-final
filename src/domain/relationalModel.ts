import type { StaffRole } from './staffRoles'

export type EntityId = string
export type Instant = string
export type LocalDate = string
export type Kurus = number
export type ReservationKind = 'standard' | 'suspended'
export type ReservationStatus = 'reserved' | 'delivered' | 'canceled' | 'no_show'
export type DataMode = 'synthetic' | 'live'

export const approvedRules = {
  studentInactivityDays: 60,
  volunteerInactivityDays: 90,
  studentBadges: [
    { code: 'yeni-kurtarici', minDelivered: 0, maxDelivered: 2 },
    { code: 'bilincli-tuketici', minDelivered: 3, maxDelivered: 7 },
    { code: 'dayanisma-dostu', minDelivered: 8, maxDelivered: 14 },
    { code: 'sonlokma-elcisi', minDelivered: 15, maxDelivered: null },
  ],
  initialReplyMinutes: { urgent: 120, normal: 1440 },
  campaignAttributionDays: 7,
  syntheticTotals: { students: 800, reservations: 2500 },
  commissionBasisPoints: 1500,
  transactionFeeKurus: 0,
  suspendedStudentPriceKurus: 0,
  suspendedCommissionKurus: 0,
} as const

export interface SourceIdentity {
  readonly batchId: EntityId
  readonly sourceEntity: string
  readonly sourceId: string
  readonly targetEntity: string
  readonly targetId: EntityId
}

export interface ObservationWindow {
  readonly mode: DataMode
  readonly subject: 'standard' | 'suspended'
  readonly start: Instant
  readonly endExclusive: Instant
}

export interface AnalysisPeriod {
  readonly start: LocalDate
  readonly endExclusive: LocalDate
  readonly asOf: Instant
  readonly timezone: 'Europe/Istanbul'
}

export interface Student {
  readonly id: EntityId
  readonly createdAt: Instant
  readonly acquisitionChannel: string | null
  readonly accountStatus: string
  readonly archivedAt: Instant | null
}

export interface ReservationItem {
  readonly id: EntityId
  readonly packageId: EntityId
  readonly orderedQuantity: number
  readonly deliveredQuantity: number
  readonly referenceUnitPriceKurus: Kurus | null
}

interface ReservationBase {
  readonly id: EntityId
  readonly studentId: EntityId
  readonly businessId: EntityId
  readonly bookedAt: Instant
  readonly pickupWindowId: EntityId | null
  readonly currentStatus: ReservationStatus
}

export type Reservation =
  | (ReservationBase & { readonly kind: 'standard'; readonly items: readonly [StandardItem, ...StandardItem[]] })
  | (ReservationBase & { readonly kind: 'suspended'; readonly items: readonly [SuspendedItem, ...SuspendedItem[]] })

type StandardItem = ReservationItem & { readonly unitPriceKurus: Kurus }
type SuspendedItem = ReservationItem & {
  readonly unitPriceKurus: 0
  readonly sourceUnitPriceKurus: Kurus | null
}

export interface ContributionPayment {
  readonly contributionId: EntityId
  readonly amountKurus: Kurus
  readonly mode: DataMode
  readonly occurredAt: Instant | null
}

export interface AllocationRequest {
  readonly unitId: EntityId
  readonly requestKey: string
}

export type AllocationResult =
  | { readonly outcome: 'allocated'; readonly allocationId: EntityId; readonly reservationId: EntityId }
  | { readonly outcome: 'unavailable' | 'ineligible' | 'request_conflict' }

export interface VerifiedStaffContext {
  readonly staffId: EntityId
  readonly roles: readonly StaffRole[]
}

export type Measurement<Value> =
  | { readonly state: 'observed'; readonly value: Value }
  | { readonly state: 'unobserved' | 'missing' | 'partial'; readonly reason: string }
