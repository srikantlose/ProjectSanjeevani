import { severityDisplay, statusDisplay } from '../lib/display'
import { useStore } from '../store'
import VerifyModal from './VerifyModal'
import WhyPanel from './WhyPanel'

function IncidentDetail({ incidentId }: { incidentId: string }) {
  const incident = useStore((s) => s.incidents[incidentId])
  if (!incident) return null

  const severity = severityDisplay(incident.severity)
  const status = statusDisplay(incident.status)

  return (
    <div className="flex flex-col gap-md">
      <div className={`bg-surface-container-lowest border border-outline-variant rounded p-md flex items-center justify-between border-l-4 ${severity.borderClass}`}>
        <div>
          <div className="font-label-caps text-label-caps text-on-surface-variant uppercase tracking-widest mb-xs">
            Incident {incident.id}
          </div>
          <h1 className="font-headline-md text-headline-md text-on-background m-0">
            {incident.camera_id} &middot; {incident.mode}
          </h1>
        </div>
        <div className="flex flex-col items-end gap-xs">
          <span className={`font-label-caps text-label-caps uppercase ${severity.textClass}`}>Severity: {severity.label}</span>
          <span className="font-label-caps text-label-caps text-on-surface-variant uppercase">Status: {status.label}</span>
        </div>
      </div>

      <WhyPanel incident={incident} />
      {incident.status === 'PENDING_VERIFICATION' && <VerifyModal incident={incident} />}
    </div>
  )
}

export default IncidentDetail
