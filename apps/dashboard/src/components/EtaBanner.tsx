import { ambulanceStateDisplay, Badge, Card } from '../lib/display'
import { useStore } from '../store'
import type { Incident } from '../types/events'

interface Props {
  incident?: Incident
}

function EtaBanner({ incident }: Props) {
  const ambulances = useStore((s) => s.ambulances)
  const dispatch = incident?.dispatch

  if (!dispatch) {
    return (
      <Card className="flex flex-col justify-center">
        <span className="font-label-caps text-label-caps text-on-surface-variant uppercase mb-xs">ETA Next Unit</span>
        <span className="font-body-bold text-body-bold text-on-surface-variant">--</span>
      </Card>
    )
  }

  const live = ambulances[dispatch.ambulance_id]
  const state = live?.state ?? 'TO_SCENE'
  const etaSeconds = live?.eta_seconds ?? dispatch.eta_seconds
  const stateDisplay = ambulanceStateDisplay(state)

  return (
    <Card className="flex flex-col justify-center gap-xs">
      <div className="flex justify-between items-start">
        <span className="font-label-caps text-label-caps text-on-surface-variant uppercase">ETA Next Unit</span>
        <Badge tone={stateDisplay} />
      </div>
      <span className="font-body-bold text-body-bold text-on-surface">
        {dispatch.ambulance_id} &rarr; {Math.round(etaSeconds)}s to {dispatch.hospital_name}
      </span>
    </Card>
  )
}

export default EtaBanner
