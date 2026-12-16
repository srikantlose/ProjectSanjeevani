import { useEffect, useState } from 'react'
import type { Incident } from '../types/events'
import { clock } from './clock'

const FROZEN_STATUSES = new Set(['DISPATCHED', 'RESOLVED'])

export function isFrozen(incident: Incident): boolean {
  return FROZEN_STATUSES.has(incident.status)
}

// Seconds from detection to now, or to the dispatch once one exists. Measured
// against the dispatch's own timestamp so a page that loads after the
// dispatch still shows the real figure.
export function elapsedSinceDetection(incident: Incident, nowMs: number): number {
  const start = Date.parse(incident.detected_at)
  const dispatchedAt = incident.dispatch?.dispatched_at ? Date.parse(incident.dispatch.dispatched_at) : NaN
  const end = isFrozen(incident) && !Number.isNaN(dispatchedAt) ? dispatchedAt : nowMs
  return Math.max(0, (end - start) / 1000)
}

export function useNow(): number {
  const [now, setNow] = useState(() => clock.now())
  useEffect(() => {
    let id: ReturnType<typeof setTimeout>
    const tick = () => {
      setNow(clock.now())
      id = setTimeout(tick, clock.tickMs())
    }
    id = setTimeout(tick, clock.tickMs())
    return () => clearTimeout(id)
  }, [])
  return now
}
