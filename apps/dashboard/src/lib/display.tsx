import type { ReactNode } from 'react'
import type { AmbulanceState, CorridorSignalState, IncidentStatus } from '../types/events'

export interface ToneClasses {
  label: string
  badgeClass: string
  borderClass: string
  barClass: string
  textClass: string
  icon: string
}

// Every class string below is written out in full (not string-concatenated)
// so Tailwind's compiler can find them by static analysis of this file.
const TONE = {
  crimson: {
    badgeClass: 'bg-primary-container text-on-primary-container',
    borderClass: 'border-l-primary',
    barClass: 'bg-primary',
    textClass: 'text-primary',
  },
  error: {
    badgeClass: 'bg-error-container text-on-error-container',
    borderClass: 'border-l-error',
    barClass: 'bg-error',
    textClass: 'text-error',
  },
  siren: {
    badgeClass: 'bg-secondary-container text-on-secondary-container',
    borderClass: 'border-l-secondary',
    barClass: 'bg-secondary',
    textClass: 'text-secondary',
  },
  mint: {
    badgeClass: 'bg-tertiary-container text-on-tertiary-container',
    borderClass: 'border-l-tertiary',
    barClass: 'bg-tertiary',
    textClass: 'text-tertiary',
  },
  muted: {
    badgeClass: 'bg-surface-container text-on-surface-variant',
    borderClass: 'border-l-outline',
    barClass: 'bg-outline',
    textClass: 'text-on-surface-variant',
  },
} as const

function tone(t: keyof typeof TONE, label: string, icon: string): ToneClasses {
  return { label, icon, ...TONE[t] }
}

const SEVERITY: Record<string, ToneClasses> = {
  HIGH: tone('crimson', 'High', 'warning'),
  MEDIUM: tone('error', 'Medium', 'error'),
  LOW: tone('mint', 'Low', 'check_circle'),
}

export function severityDisplay(severity: string): ToneClasses {
  return SEVERITY[severity] ?? tone('muted', severity, 'help')
}

const STATUS: Record<IncidentStatus, ToneClasses> = {
  PENDING_VERIFICATION: tone('siren', 'Pending verification', 'pending_actions'),
  CONFIRMED: tone('mint', 'Confirmed', 'check_circle'),
  DISPATCHED: tone('crimson', 'Dispatched', 'local_shipping'),
  REJECTED: tone('muted', 'Rejected', 'cancel'),
  RESOLVED: tone('muted', 'Resolved', 'task_alt'),
}

export function statusDisplay(status: IncidentStatus): ToneClasses {
  return STATUS[status] ?? tone('muted', status, 'help')
}

const AMBULANCE_STATE: Record<AmbulanceState, ToneClasses> = {
  TO_SCENE: tone('crimson', 'To scene', 'directions_car'),
  AT_SCENE: tone('error', 'At scene', 'location_on'),
  TO_HOSPITAL: tone('siren', 'To hospital', 'local_hospital'),
  ARRIVED: tone('mint', 'Arrived', 'check_circle'),
}

export function ambulanceStateDisplay(state: AmbulanceState): ToneClasses {
  return AMBULANCE_STATE[state] ?? tone('muted', state, 'help')
}

const CORRIDOR_STATE: Record<CorridorSignalState, ToneClasses> = {
  GREEN: tone('mint', 'Green', 'traffic'),
  DEFAULT: tone('muted', 'Default', 'traffic'),
}

export function corridorStateDisplay(state: CorridorSignalState): ToneClasses {
  return CORRIDOR_STATE[state] ?? tone('muted', state, 'traffic')
}

export function Badge({ tone: t, className = '' }: { tone: ToneClasses; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-xs px-sm py-xs rounded font-label-caps text-label-caps uppercase ${t.badgeClass} ${className}`}
    >
      <span className="material-symbols-outlined text-[14px]">{t.icon}</span>
      {t.label}
    </span>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`bg-surface-container-lowest border border-outline-variant rounded p-md ${className}`}>
      {children}
    </div>
  )
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <div className="font-label-caps text-label-caps text-on-surface-variant uppercase border-b border-outline-variant pb-xs mb-sm">
      {children}
    </div>
  )
}

export function StatCard({ label, value, unit, className = '' }: { label: string; value: ReactNode; unit?: string; className?: string }) {
  return (
    <Card className={`flex flex-col justify-center ${className}`}>
      <span className="font-label-caps text-label-caps text-on-surface-variant uppercase mb-xs">{label}</span>
      <div className="flex items-end gap-xs">
        <span className="font-stat-lg text-stat-lg text-on-surface leading-none">{value}</span>
        {unit && <span className="text-on-surface-variant text-sm mb-1">{unit}</span>}
      </div>
    </Card>
  )
}
