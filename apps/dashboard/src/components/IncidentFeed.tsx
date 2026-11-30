import { useState } from 'react'
import { Icon, istTime, Pill, severityDisplay, signalMeta, statusDisplay } from '../lib/display'
import { useStore } from '../store'
import type { Incident } from '../types/events'

interface IncidentCardProps {
  incident: Incident
  isSelected: boolean
  onSelect: (id: string) => void
}

function leadSignals(incident: Incident): string {
  const names = Object.entries(incident.signals)
    .filter(([, score]) => score > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([key]) => signalMeta(key).name)
  return names.length ? names.join(' + ') : 'No signal detail recorded'
}

function IncidentCard({ incident, isSelected, onSelect }: IncidentCardProps) {
  const severity = severityDisplay(incident.severity)
  const status = statusDisplay(incident.status)
  const isClosed = incident.status === 'REJECTED' || incident.status === 'RESOLVED'

  return (
    <button
      type="button"
      onClick={() => onSelect(incident.id)}
      aria-pressed={isSelected}
      data-incident={incident.id}
      className={`w-full shrink-0 text-left rounded-tile bg-card p-3.5 flex gap-3 items-start cursor-pointer transition-all shadow-card hover:shadow-lift focus-visible:outline-2 focus-visible:outline-herb ${
        isSelected ? 'ring-2 ring-herb' : 'ring-0'
      } ${isClosed ? 'opacity-60 hover:opacity-90' : ''}`}
    >
      <span className={`w-11 h-11 shrink-0 rounded-[14px] grid place-items-center ${severity.solid}`}>
        <Icon name={severity.icon} className="text-[22px]" />
      </span>
      <span className="min-w-0 flex-1 flex flex-col">
        <span className="flex items-baseline justify-between gap-2">
          <span className="font-display font-semibold text-[17px] leading-tight text-ink truncate">{incident.location.label}</span>
          <span className="text-[13px] text-ink-3 tabular whitespace-nowrap">{istTime(incident.detected_at)}</span>
        </span>
        <span className="text-[13.5px] text-ink-2 mt-0.5 truncate">{leadSignals(incident)}</span>
        <span className="mt-2 flex flex-wrap gap-1.5">
          <Pill tone={status} />
        </span>
      </span>
    </button>
  )
}

interface IncidentFeedProps {
  onSelect: (id: string) => void
  selectedId?: string | null
}

function IncidentFeed({ onSelect, selectedId }: IncidentFeedProps) {
  const incidents = useStore((s) => s.incidents)
  const [showDismissed, setShowDismissed] = useState(false)
  const sorted = Object.values(incidents).sort((a, b) => (a.detected_at < b.detected_at ? 1 : -1))
  // False alarms and duplicate fires on the same event fold away so the live
  // ones stay in view.
  const live = sorted.filter((i) => i.status !== 'REJECTED')
  const dismissed = sorted.filter((i) => i.status === 'REJECTED')

  if (sorted.length === 0) {
    return (
      <div className="rounded-tile bg-card/60 border-2 border-dashed border-line px-4 py-6 text-center text-ink-3 text-[14px]">
        No incidents yet. New ones appear here the moment the engine flags them.
      </div>
    )
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2.5 lg:overflow-y-auto -mx-1.5 px-1.5 pt-0.5 pb-3">
      {live.map((incident) => (
        <IncidentCard key={incident.id} incident={incident} isSelected={incident.id === selectedId} onSelect={onSelect} />
      ))}
      {dismissed.length > 0 && (
        <button
          type="button"
          onClick={() => setShowDismissed((v) => !v)}
          aria-expanded={showDismissed}
          className="shrink-0 self-start flex items-center gap-1.5 rounded-chip px-3 py-1.5 text-[13.5px] font-medium text-ink-2 hover:bg-card hover:text-ink transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-herb"
        >
          <Icon name={showDismissed ? 'expand_less' : 'expand_more'} className="text-[20px]" />
          {showDismissed ? 'Hide' : 'Show'} {dismissed.length} dismissed
        </button>
      )}
      {showDismissed &&
        dismissed.map((incident) => (
          <IncidentCard key={incident.id} incident={incident} isSelected={incident.id === selectedId} onSelect={onSelect} />
        ))}
    </div>
  )
}

export default IncidentFeed
