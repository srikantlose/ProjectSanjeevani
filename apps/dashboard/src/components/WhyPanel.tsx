import { Card, CardTitle, Icon, severityDisplay, severityReasonText, signalMeta, summarizeReasons } from '../lib/display'
import type { Incident } from '../types/events'

function WhyPanel({ incident }: { incident: Incident }) {
  const signals = Object.entries(incident.signals).sort((a, b) => b[1] - a[1])
  const findings = summarizeReasons(incident.reasons)
  const severity = severityDisplay(incident.severity)
  const severityNotes = incident.severity_reasons.map(severityReasonText)

  return (
    <Card className="flex flex-col gap-5">
      <CardTitle icon="manage_search">Why it was flagged</CardTitle>

      <ul className="flex flex-col gap-3.5 m-0 p-0 list-none">
        {signals.map(([key, score]) => {
          const meta = signalMeta(key)
          const seen = score > 0
          const pct = Math.min(1, Math.max(0, score)) * 100
          return (
            <li key={key} className={`flex items-center gap-3 ${seen ? '' : 'opacity-55'}`}>
              <span className={`w-10 h-10 shrink-0 rounded-[13px] grid place-items-center ${seen ? 'bg-herb-soft text-herb-ink' : 'bg-sunken text-ink-3'}`}>
                <Icon name={meta.icon} className="text-[21px]" />
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold text-[15px] text-ink">{meta.name}</span>
                  <span className="text-[13.5px] text-ink-2 tabular">{seen ? score.toFixed(2) : 'not seen'}</span>
                </div>
                <div className="mt-1.5 h-2 rounded-full bg-herb-soft overflow-hidden" title={`${meta.name}: ${score.toFixed(2)}`}>
                  <div className="h-full rounded-full bg-herb" style={{ width: `${pct}%` }} />
                </div>
              </div>
            </li>
          )
        })}
      </ul>

      {findings.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="font-display font-semibold text-[16px] text-ink m-0">What the engine noticed</h3>
          <ul className="flex flex-col gap-2 m-0 p-0 list-none">
            {findings.map((f) => (
              <li key={`${f.signal}-${f.text}`} className="flex items-start gap-2.5 text-[14.5px] leading-snug text-ink-2">
                <Icon name={signalMeta(f.signal).icon} className="text-[18px] text-herb mt-px" />
                <span>{f.text}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {severityNotes.length > 0 && (
        <div className={`rounded-tile px-4 py-3 ${severity.pill}`}>
          <span className="flex items-center gap-1.5 font-semibold text-[14.5px]">
            <Icon name={severity.icon} className="text-[18px]" />
            Rated {severity.label.toLowerCase()} because
          </span>
          <ul className="mt-1 mb-0 pl-6 text-[14px] leading-snug">
            {severityNotes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  )
}

export default WhyPanel
