import { useEffect, useState } from 'react'
import type { Incident } from '../types/events'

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

export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])
  return now
}
