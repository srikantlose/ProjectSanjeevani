import { Link } from 'react-router-dom'
import { Card, cameraLabel, humanDuration, Icon, istTime, Pill, severityDisplay, statusDisplay } from '../lib/display'
import { elapsedSinceDetection, isFrozen, useNow } from '../lib/time'
import { useStore } from '../store'
import type { Incident } from '../types/events'
import GoldenHourDial from './GoldenHourDial'
import VerifyModal, { EvidenceVideo } from './VerifyModal'
import WhyPanel from './WhyPanel'

function Outcome({ incident }: { incident: Incident }) {
  const d = incident.dispatch
  let icon = 'check_circle'
  let tone = 'bg-herb-soft text-herb-ink'
  let text: string
  if (incident.status === 'REJECTED') {
    icon = 'block'
    tone = 'bg-sunken text-ink-2'
    text = 'Marked as a false alarm. No ambulance was sent.'
  } else if (incident.status === 'CONFIRMED' && !d) {
    icon = 'progress_activity'
    text = 'Confirmed. Assigning the nearest free ambulance…'
  } else if (incident.status === 'RESOLVED') {
    icon = 'task_alt'
    text = d ? `Patient handed over at ${d.hospital_name}.` : 'Resolved.'
  } else {
    text = d ? `Ambulance ${d.ambulance_id} is on its way, then on to ${d.hospital_name}.` : 'Confirmed.'
  }

  return (
    <div className={`rounded-tile px-4 py-3 flex flex-wrap items-center gap-x-3 gap-y-2 ${tone}`}>
      <Icon name={icon} className={`text-[22px] ${icon === 'progress_activity' ? 'animate-spin' : ''}`} />
      <span className="flex-1 min-w-[12rem] font-semibold text-[15px]">{text}</span>
      {d && incident.status === 'DISPATCHED' && (
        <Link
          to="/dispatch"
          className="inline-flex items-center gap-1 rounded-chip bg-card text-ink px-3.5 py-1.5 text-[14px] font-semibold shadow-card hover:shadow-lift transition-shadow"
        >
          Follow on the map
          <Icon name="arrow_forward" className="text-[18px]" />
        </Link>
      )}
    </div>
  )
}

function IncidentDetail({ incidentId }: { incidentId: string }) {
  const incident = useStore((s) => s.incidents[incidentId])
  const now = useNow()
  if (!incident) return null

  const severity = severityDisplay(incident.severity)
  const status = statusDisplay(incident.status)
  const elapsed = elapsedSinceDetection(incident, now)
  const frozen = isFrozen(incident)
  const pending = incident.status === 'PENDING_VERIFICATION'

  return (
    <div className="flex flex-col gap-5">
      <Card className="flex items-center gap-5">
        <span className={`hidden sm:grid w-16 h-16 shrink-0 rounded-[20px] place-items-center ${severity.solid}`}>
          <Icon name={severity.icon} className="text-[34px]" />
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap gap-2 mb-2">
            <Pill tone={severity} />
            <Pill tone={status} />
          </div>
          <h1 className="font-display font-bold text-[30px] leading-[1.1] text-ink m-0">{incident.location.label}</h1>
          <p className="m-0 mt-1 text-ink-2 text-[14.5px]">
            {cameraLabel(incident)} · flagged at {istTime(incident.detected_at, true)} IST
          </p>
        </div>
        <div className="hidden md:flex items-center gap-4 pl-5 border-l border-line">
          <div className="text-right leading-tight">
            <span className="block text-[13px] text-ink-3">{frozen ? 'Flagged to dispatched' : 'Golden hour used'}</span>
            <span className="block font-semibold text-[17px] text-ink mt-0.5">{humanDuration(elapsed)}</span>
          </div>
          <GoldenHourDial elapsedSeconds={elapsed} size={84} />
        </div>
      </Card>

      {pending ? (
        <div className="grid grid-cols-1 xl:grid-cols-[3fr_2fr] gap-5 items-start">
          <VerifyModal incident={incident} />
          <WhyPanel incident={incident} />
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-[3fr_2fr] gap-5 items-start">
          <Card className="flex flex-col gap-4">
            <Outcome incident={incident} />
            <EvidenceVideo incident={incident} />
          </Card>
          <WhyPanel incident={incident} />
        </div>
      )}
    </div>
  )
}

export default IncidentDetail
