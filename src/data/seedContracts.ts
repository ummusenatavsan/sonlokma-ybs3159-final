import type { AnalysisPeriod, EntityId, Measurement, Reservation, VerifiedStaffContext } from '../domain/relationalModel'

export interface SeedSnapshotInfo {
  readonly synthetic: true
  readonly generatorVersion: string
  readonly fingerprint: string
  readonly sourceCoverage: readonly {
    readonly sourceId: string
    readonly end: string
  }[]
}

export interface ReservationFilter {
  readonly period: AnalysisPeriod
  readonly businessId?: EntityId
  readonly kind?: Reservation['kind']
}

export interface ReservationPage {
  readonly rows: readonly Reservation[]
  readonly nextCursor: string | null
}

// Implement on the trusted server boundary. A browser must never supply its own verified context.
export interface ServerReservationReader {
  list(context: VerifiedStaffContext, filter: ReservationFilter, cursor?: string):
    Promise<Measurement<ReservationPage>>
}

