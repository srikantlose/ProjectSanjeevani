import { Card, humanDuration, istTime } from '../lib/display'
import { elapsedSinceDetection, isFrozen, useNow } from '../lib/time'
import type { Incident } from '../types/events'
import GoldenHourDial from './GoldenHourDial'

const GOLDEN_HOUR_S = 60 * 60

// The golden-hour clock for the active incident: it runs from detection and
// freezes at the moment the dispatch is created.
function Stopwatch({ incident }: { incident?: Incident }) {
  const now = useNow()

  if (!incident) {
    return (
      <Card className="flex items-center gap-5">
        <GoldenHourDial elapsedSeconds={0} size={116} />
        <div className="flex flex-col gap-1">
          <span className="text-[14px] font-medium text-ink-2">Golden hour</span>
          <span className="font-display font-semibold text-[21px] leading-tight text-ink">No active response</span>
          <span className="text-[13.5px] leading-snug text-ink-3">The clock starts the moment the cameras flag an incident.</span>
        </div>
      </Card>
    )
  }

  const elapsed = elapsedSinceDetection(incident, now)
  const frozen = isFrozen(incident)

  return (
    <Card className="flex items-center gap-5">
      <GoldenHourDial elapsedSeconds={elapsed} size={116} caption={frozen ? 'to dispatch' : 'of 60 min'} />
      <div className="flex flex-col gap-1 min-w-0">
        <span className="text-[14px] font-medium text-ink-2">{frozen ? 'Flagged to dispatched in' : 'Golden hour running'}</span>
        <span className="font-display font-semibold text-[21px] leading-tight text-ink">
          {frozen ? humanDuration(elapsed) : `${humanDuration(GOLDEN_HOUR_S - elapsed)} left`}
        </span>
        <span className="text-[13.5px] leading-snug text-ink-3">
          {incident.location.label}, flagged {istTime(incident.detected_at)} IST
        </span>
      </div>
    </Card>
  )
}

export default Stopwatch
