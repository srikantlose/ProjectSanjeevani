import { Badge, severityDisplay, statusDisplay } from '../lib/display'
import { useStore } from '../store'
import type { Incident } from '../types/events'

interface IncidentCardProps {
  incident: Incident
  isSelected: boolean
  onSelect: (id: string) => void
}

function IncidentCard({ incident, isSelected, onSelect }: IncidentCardProps) {
  const severity = severityDisplay(incident.severity)
  const status = statusDisplay(incident.status)
  const isResolved = incident.status === 'REJECTED' || incident.status === 'RESOLVED'

  return (
    <button
      type="button"
      onClick={() => onSelect(incident.id)}
      className={`w-full text-left bg-surface-container-lowest border rounded flex overflow-hidden transition-colors cursor-pointer hover:bg-surface-container-low ${
        isSelected ? 'border-secondary' : 'border-outline-variant'
      } ${isResolved ? 'opacity-70' : ''}`}
    >
      <div className={`w-1 shrink-0 ${severity.barClass}`} />
      <div className="p-sm w-full flex flex-col gap-xs">
        <div className="flex justify-between items-start gap-sm">
          <span className={`font-label-caps text-[10px] uppercase font-bold ${severity.textClass}`}>{incident.id}</span>
          <Badge tone={status} />
        </div>
        <p className={`font-body-bold text-body-bold text-on-surface ${isResolved ? 'line-through' : ''}`}>
          {incident.camera_id} &middot; {incident.mode}
        </p>
        <p className="text-sm text-on-surface-variant">{incident.reasons[0] ?? 'No reason recorded'}</p>
        <div className="flex gap-xs">
          <Badge tone={severity} />
        </div>
      </div>
    </button>
  )
}

interface IncidentFeedProps {
  onSelect: (id: string) => void
  selectedId?: string | null
}

function IncidentFeed({ onSelect, selectedId }: IncidentFeedProps) {
  const incidents = useStore((s) => s.incidents)
  const sorted = Object.values(incidents).sort((a, b) => (a.detected_at < b.detected_at ? 1 : -1))

  if (sorted.length === 0) {
    return <p className="text-on-surface-variant text-sm px-1">No incidents detected yet.</p>
  }

  return (
    <div className="flex-1 overflow-y-auto flex flex-col gap-sm pr-1">
      {sorted.map((incident) => (
        <IncidentCard key={incident.id} incident={incident} isSelected={incident.id === selectedId} onSelect={onSelect} />
      ))}
    </div>
  )
}

export default IncidentFeed
