import { useEffect, useState } from 'react'
import { StatCard } from '../lib/display'
import type { Incident } from '../types/events'

const FROZEN_STATUSES = new Set(['DISPATCHED', 'RESOLVED'])

interface Props {
  incident?: Incident
}

function formatMMSS(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60)
  const s = totalSeconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function Stopwatch({ incident }: Props) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!incident || FROZEN_STATUSES.has(incident.status)) {
      setNow(Date.now())
      return
    }
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [incident?.status])

  if (!incident) {
    return <StatCard label="Crash-to-Dispatch" value="--:--" />
  }

  const elapsedSeconds = Math.max(0, Math.floor((now - Date.parse(incident.detected_at)) / 1000))
  const frozen = FROZEN_STATUSES.has(incident.status)

  return (
    <StatCard
      label="Crash-to-Dispatch"
      value={formatMMSS(elapsedSeconds)}
      unit={frozen ? 'frozen' : undefined}
      className={frozen ? '' : 'border-l-2 border-l-primary'}
    />
  )
}

export default Stopwatch
