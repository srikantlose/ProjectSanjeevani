import type { ReactNode } from 'react'
import type { Incident, IncidentStatus } from '../types/events'

// ---------------------------------------------------------------------------
// Tones. Every class string is written out in full so Tailwind's compiler can
// find it by static analysis.

export interface Tone {
  label: string
  icon: string
  pill: string // soft background + ink, for pills/badges
  solid: string // solid background, for icon tiles
  text: string // coloured text on a card
  bar: string // progress/score bar fill
}

const TONES = {
  alert: { pill: 'bg-alert-soft text-alert-ink', solid: 'bg-alert text-on-alert', text: 'text-alert', bar: 'bg-alert' },
  saffron: { pill: 'bg-saffron-soft text-saffron-ink', solid: 'bg-saffron text-[#2a1600]', text: 'text-saffron-ink', bar: 'bg-saffron' },
  herb: { pill: 'bg-herb-soft text-herb-ink', solid: 'bg-herb text-on-herb', text: 'text-herb', bar: 'bg-herb' },
  gold: { pill: 'bg-gold-soft text-ink', solid: 'bg-gold text-[#2a1e00]', text: 'text-gold', bar: 'bg-gold' },
  quiet: { pill: 'bg-sunken text-ink-2', solid: 'bg-sunken text-ink-2', text: 'text-ink-3', bar: 'bg-ink-3' },
} as const

function tone(t: keyof typeof TONES, label: string, icon: string): Tone {
  return { label, icon, ...TONES[t] }
}

const SEVERITY: Record<string, Tone> = {
  HIGH: tone('alert', 'High severity', 'emergency_home'),
  MEDIUM: tone('saffron', 'Medium severity', 'warning'),
  LOW: tone('herb', 'Low severity', 'info'),
}

export function severityDisplay(severity: string): Tone {
  return SEVERITY[severity] ?? tone('quiet', severity, 'help')
}

const STATUS: Record<IncidentStatus, Tone> = {
  PENDING_VERIFICATION: tone('saffron', 'Needs review', 'visibility'),
  CONFIRMED: tone('herb', 'Confirmed', 'check_circle'),
  DISPATCHED: tone('herb', 'Ambulance dispatched', 'ambulance'),
  REJECTED: tone('quiet', 'Rejected', 'block'),
  RESOLVED: tone('quiet', 'Resolved', 'task_alt'),
}

export function statusDisplay(status: IncidentStatus): Tone {
  return STATUS[status] ?? tone('quiet', status, 'help')
}

// ---------------------------------------------------------------------------
// Signals: plain-language names for the engine's five detectors.

const SIGNALS: Record<string, { name: string; icon: string; blurb: string }> = {
  crowd: { name: 'Crowd gathering', icon: 'groups', blurb: 'People converge on the road and stay' },
  collision: { name: 'Vehicle impact', icon: 'car_crash', blurb: 'Tracks overlap with a sudden speed drop' },
  rider_down: { name: 'Rider down', icon: 'two_wheeler', blurb: 'A person lying beside a stopped two-wheeler' },
  flow: { name: 'Traffic stalls', icon: 'traffic_jam', blurb: 'Throughput collapses below normal' },
  stationary: { name: 'Stopped in lane', icon: 'do_not_disturb_on', blurb: 'A vehicle at rest in a live lane' },
}

export function signalMeta(key: string) {
  return SIGNALS[key] ?? { name: key.replace(/_/g, ' '), icon: 'sensors', blurb: '' }
}

// Collapses the engine's per-track reason lines (one per track or track pair)
// into one readable line per kind of evidence, keeping counts and ranges.
export function summarizeReasons(reasons: string[]): { signal: string; text: string }[] {
  const groups = new Map<string, { signal: string; text: string; count: number; values: number[] }>()
  const add = (key: string, signal: string, text: string, value?: number) => {
    const g = groups.get(key) ?? { signal, text, count: 0, values: [] }
    g.count += 1
    if (value !== undefined) g.values.push(value)
    groups.set(key, g)
  }

  for (const raw of reasons) {
    const m = raw.match(/^(\w+): (.*)$/)
    const signal = m ? m[1] : 'other'
    const body = m ? m[2] : raw
    let r: RegExpMatchArray | null
    if ((r = body.match(/^tracks .* overlap\+velocity-drop \(awaiting confirmation\)$/))) {
      add('collision-pending', signal, 'overlapped with a sudden speed drop, waiting to see if they stay stopped')
    } else if ((r = body.match(/^tracks .* stationary-confirmed after impact$/))) {
      add('collision-confirmed', signal, 'collided and stayed stopped after the impact')
    } else if ((r = body.match(/^track \d+ at rest for ([\d.]+)s$/))) {
      add('stationary', signal, 'at rest in a live lane', Number(r[1]))
    } else if ((r = body.match(/^cluster grew by (\d+) members within (\d+)s and settled/))) {
      add(`crowd-grew-${r[1]}-${r[2]}`, signal, `${r[1]} people gathered within ${r[2]} s and stayed put`)
    } else if ((r = body.match(/^convergence confirmed \(mean cos-sim ([\d.]+)\)$/))) {
      add('crowd-converge', signal, `they walked toward the same spot (alignment ${r[1]})`)
    } else {
      add(raw, signal, body)
    }
  }

  return [...groups.entries()].map(([key, g]) => {
    if (key === 'collision-pending' || key === 'collision-confirmed') {
      return { signal: g.signal, text: `${g.count} vehicle pair${g.count === 1 ? '' : 's'} ${g.text}` }
    }
    if (key === 'stationary') {
      const lo = Math.min(...g.values)
      const hi = Math.max(...g.values)
      const span = lo === hi ? `${lo.toFixed(0)} s` : `${lo.toFixed(0)}–${hi.toFixed(0)} s`
      return { signal: g.signal, text: `${g.count} vehicle${g.count === 1 ? '' : 's'} ${g.text} for ${span}` }
    }
    return { signal: g.signal, text: g.count > 1 ? `${g.text} (×${g.count})` : g.text }
  })
}

// ---------------------------------------------------------------------------
// Places and times. The control room runs on Indian Standard Time.

const IST_TIME = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false })
const IST_TIME_S = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})

export function istTime(iso: string | number | Date, withSeconds = false): string {
  const d = new Date(iso)
  return (withSeconds ? IST_TIME_S : IST_TIME).format(d)
}

export function minutesSeconds(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds))
  const m = Math.floor(s / 60)
  return `${m}:${String(s % 60).padStart(2, '0')}`
}

export function humanDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds))
  if (s < 60) return `${s} s`
  const m = Math.floor(s / 60)
  const rest = s % 60
  return rest ? `${m} min ${rest} s` : `${m} min`
}

export function cameraLabel(incident: Pick<Incident, 'camera_id' | 'mode'>): string {
  const kind = incident.mode === 'highway' ? 'Highway camera' : 'City junction camera'
  return `${kind} · ${incident.camera_id}`
}

// ---------------------------------------------------------------------------
// Primitives

export function Icon({ name, className = '' }: { name: string; className?: string }) {
  return (
    <span className={`icon ${className}`} aria-hidden="true">
      {name}
    </span>
  )
}

export function Pill({ tone: t, className = '', label }: { tone: Tone; className?: string; label?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-chip pl-2 pr-3 py-1 text-[13px] leading-none font-semibold whitespace-nowrap ${t.pill} ${className}`}>
      <Icon name={t.icon} className="text-[16px]" />
      {label ?? t.label}
    </span>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`bg-card rounded-card shadow-card p-5 ${className}`}>{children}</div>
}

export function CardTitle({ icon, children, aside }: { icon?: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 mb-4">
      <h2 className="flex items-center gap-2 font-display font-semibold text-[19px] leading-tight text-ink m-0">
        {icon && <Icon name={icon} className="text-[20px] text-herb" />}
        {children}
      </h2>
      {aside}
    </div>
  )
}

export function SectionHeading({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex items-center justify-between px-1 mb-2.5">
      <h2 className="font-display font-semibold text-[17px] text-ink m-0">{children}</h2>
      {aside}
    </div>
  )
}

export function StatCard({
  label,
  value,
  unit,
  icon,
  hint,
  className = '',
}: {
  label: string
  value: ReactNode
  unit?: string
  icon?: string
  hint?: string
  className?: string
}) {
  return (
    <Card className={`flex flex-col gap-1.5 ${className}`}>
      <span className="flex items-center gap-1.5 text-[14.5px] text-ink-2 font-medium">
        {icon && <Icon name={icon} className="text-[18px] text-herb" />}
        {label}
      </span>
      <div className="flex items-baseline gap-1.5">
        <span className="font-semibold text-[36px] leading-none text-ink">{value}</span>
        {unit && <span className="text-ink-3 text-[15px]">{unit}</span>}
      </div>
      {hint && <span className="text-[13px] leading-snug text-ink-3">{hint}</span>}
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Hospital pre-alerts and severity rules, in plain language.

const INCIDENT_TYPES: Record<string, { label: string; icon: string }> = {
  rider_down: { label: 'Two-wheeler rider down', icon: 'two_wheeler' },
  collision: { label: 'Road collision', icon: 'car_crash' },
  stationary_vehicle: { label: 'Stalled vehicle in a live lane', icon: 'do_not_disturb_on' },
  unspecified: { label: 'Road incident, type not yet known', icon: 'emergency' },
}

export function incidentTypeDisplay(type: string) {
  return INCIDENT_TYPES[type] ?? { label: type.replace(/_/g, ' '), icon: 'emergency' }
}

// "severity HIGH: multi-vehicle collision (5 vehicles)" -> "Multi-vehicle collision (5 vehicles)"
export function severityReasonText(reason: string): string {
  const body = reason.replace(/^severity \w+:\s*/i, '')
  return body.charAt(0).toUpperCase() + body.slice(1)
}
