import { Card, SectionLabel } from '../lib/display'
import type { Incident } from '../types/events'

function signalLabel(name: string): string {
  return name.replace(/_/g, ' ')
}

function WhyPanel({ incident }: { incident: Incident }) {
  return (
    <Card className="flex flex-col gap-sm">
      <SectionLabel>Why</SectionLabel>
      <div className="flex flex-col gap-sm">
        {Object.entries(incident.signals).map(([name, score]) => (
          <div key={name} className="flex items-center gap-md">
            <span className="font-body-base text-body-base text-on-surface capitalize w-28 shrink-0">{signalLabel(name)}</span>
            <div className="flex-1 bg-surface-container h-2 rounded-full overflow-hidden">
              <div className="bg-primary h-full" style={{ width: `${Math.min(1, Math.max(0, score)) * 100}%` }} />
            </div>
            <span className="font-label-caps text-label-caps text-on-surface-variant w-10 text-right">{score.toFixed(2)}</span>
          </div>
        ))}
      </div>
      {incident.reasons.length > 0 && (
        <ul className="flex flex-col gap-xs mt-sm border-t border-outline-variant pt-sm">
          {incident.reasons.map((reason) => (
            <li key={reason} className="text-sm text-on-surface-variant flex items-start gap-xs">
              <span className="material-symbols-outlined text-[16px] mt-0.5">chevron_right</span>
              {reason}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

export default WhyPanel
