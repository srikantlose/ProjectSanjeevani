import { API_BASE, verifyIncident } from '../lib/api'
import { Card, SectionLabel } from '../lib/display'
import type { Incident } from '../types/events'

function VerifyModal({ incident }: { incident: Incident }) {
  const handleDecision = async (decision: 'confirm' | 'reject') => {
    try {
      await verifyIncident(incident.id, decision)
    } catch (err) {
      console.error('verifyIncident failed', err)
    }
  }

  return (
    <dialog open className="w-full max-w-none p-0 bg-transparent border-0">
      <Card className="flex flex-col gap-sm">
        <SectionLabel>Verify Incident</SectionLabel>
        {incident.evidence.clip_url && (
          // eslint-disable-next-line jsx-a11y/media-has-caption
          <video controls src={`${API_BASE}${incident.evidence.clip_url}`} className="w-full rounded" />
        )}
        <div className="flex gap-sm mt-sm">
          <button
            type="button"
            onClick={() => handleDecision('confirm')}
            className="flex-1 h-12 bg-primary text-on-primary font-body-bold text-body-bold rounded flex items-center justify-center gap-sm hover:bg-primary-container transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined">check</span>
            Confirm
          </button>
          <button
            type="button"
            onClick={() => handleDecision('reject')}
            className="flex-1 h-12 bg-surface text-on-surface border border-outline-variant font-body-bold text-body-bold rounded flex items-center justify-center gap-sm hover:bg-surface-container-high transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined">close</span>
            Reject
          </button>
        </div>
      </Card>
    </dialog>
  )
}

export default VerifyModal
