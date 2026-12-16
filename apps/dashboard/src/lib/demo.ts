// Replay demo: plays a recorded real run in the browser, so the dashboard can
// be hosted without the API, the detection engine or the ambulance
// simulation behind it.
//
// The recording (public/demo/recording.json, made by scripts/record_demo.mjs)
// holds every WebSocket message from a live run of both demo cameras, plus
// the operator's decisions. It splits into two kinds of timeline:
//
// - The engine's: alerts as the cameras raised them, and the operator
//   dismissing the repeat alerts for the same events. These play on their
//   own, at their recorded times.
// - One per confirmed incident: confirmation, dispatch, every ambulance
//   position, corridor change, hospital pre-alert and hand-over. These start
//   only when the visitor confirms that incident themselves, with every
//   timestamp shifted to the moment they did.

import { create } from 'zustand'
import { useStore } from '../store'
import type { WSMessage } from '../types/events'
import type { HospitalRecord, JunctionRecord } from './api'
import { clock } from './clock'

export const IS_DEMO = import.meta.env.VITE_DEMO === '1'

export const DEMO_SPEEDS = [1, 4, 10] as const
const DEFAULT_SPEED = 1 // real time; the visitor can speed it up
const LEAD_MS = 4000 // the first alert arrives this long after the replay starts
const TICK_MS = 100

interface Recording {
  recorded_at: string
  t0: number
  snapshot: { hospitals: HospitalRecord[]; junctions: JunctionRecord[]; metrics: Record<string, unknown> }
  primaries: string[]
  decisions: { t: number; id: string; decision: 'confirm' | 'reject' }[]
  events: { t: number; msg: WSMessage }[]
}

interface Scheduled {
  at: number // virtual time to apply it
  shift: number // ms to add to every timestamp inside the message
  msg: WSMessage
}

// Thrown by demoVerify for a decision the recording can't play out; the
// message is shown to the visitor as-is.
export class DemoNotice extends Error {}

export const useDemo = create<{ speed: number; recordedAt: string | null; finished: boolean }>()(() => ({
  speed: DEFAULT_SPEED,
  recordedAt: null,
  finished: false,
}))

let request: Promise<Recording> | null = null
function load(): Promise<Recording> {
  request ??= fetch('/demo/recording.json').then((res) => {
    if (!res.ok) throw new Error(`recording.json: ${res.status}`)
    return res.json() as Promise<Recording>
  })
  request.catch(() => {
    request = null
  })
  return request
}

export const demoData = {
  hospitals: () => load().then((r) => r.snapshot.hospitals),
  junctions: () => load().then((r) => r.snapshot.junctions),
  metrics: () => load().then((r) => r.snapshot.metrics),
}

// --- splitting the recording -------------------------------------------------

interface Plan {
  t0: number
  offset: number // recorded time that maps to the replay's start
  engine: { t: number; msg: WSMessage }[]
  dispatches: Map<string, { t: number; msg: WSMessage }[]>
  confirmedAt: Map<string, number>
}

function makePlan(r: Recording): Plan {
  const primaries = new Set(r.primaries)
  const dispatchOwner = new Map<string, string>()
  for (const { msg } of r.events) {
    if (msg.type === 'incident.updated' && msg.payload.dispatch) dispatchOwner.set(msg.payload.dispatch.dispatch_id, msg.payload.id)
  }

  const ownerOf = (msg: WSMessage): string | undefined => {
    switch (msg.type) {
      case 'incident.updated':
        return msg.payload.status === 'REJECTED' ? undefined : msg.payload.id
      case 'ambulance.position':
      case 'corridor.updated':
      case 'hospital.alert':
        return dispatchOwner.get(msg.payload.dispatch_id)
      default:
        return undefined
    }
  }

  const engine: Plan['engine'] = []
  const dispatches: Plan['dispatches'] = new Map()
  for (const e of r.events) {
    const owner = ownerOf(e.msg)
    if (owner && primaries.has(owner)) {
      if (!dispatches.has(owner)) dispatches.set(owner, [])
      dispatches.get(owner)!.push(e)
    } else {
      engine.push(e)
    }
  }

  const confirmedAt = new Map(r.decisions.filter((d) => d.decision === 'confirm').map((d) => [d.id, d.t]))
  const firstAlert = r.events.find((e) => e.msg.type === 'incident.new')
  return { t0: r.t0, offset: (firstAlert?.t ?? 0) - LEAD_MS, engine, dispatches, confirmedAt }
}

// Moves every timestamp in a message by `shift` ms, so recorded times line up
// with the replay's clock.
function rebase(msg: WSMessage, shift: number): WSMessage {
  const move = (iso: string) => new Date(Date.parse(iso) + shift).toISOString()
  const copy = structuredClone(msg)
  copy.ts = move(copy.ts)
  if (copy.type === 'incident.new') {
    copy.payload.detected_at = move(copy.payload.detected_at)
    copy.payload.evidence.snapshot_url = null // the replay ships clips, not stills
  }
  if (copy.type === 'incident.updated' && copy.payload.dispatch?.dispatched_at) {
    copy.payload.dispatch.dispatched_at = move(copy.payload.dispatch.dispatched_at)
  }
  return copy
}

// --- the player ----------------------------------------------------------------

let plan: Plan | null = null
let queue: Scheduled[] = []
let timer: ReturnType<typeof setInterval> | null = null
let generation = 0

function schedule(items: { t: number; msg: WSMessage }[], at: (t: number) => number) {
  for (const { t, msg } of items) {
    const when = at(t)
    queue.push({ at: when, shift: when - (plan!.t0 + t), msg })
  }
  queue.sort((a, b) => a.at - b.at)
}

function tick() {
  const now = clock.now()
  const store = useStore.getState()
  while (queue.length && queue[0].at <= now) {
    const item = queue.shift()!
    store.applyMessage(rebase(item.msg, item.shift))
  }
  const waiting = Object.values(useStore.getState().incidents).some((i) => i.status === 'PENDING_VERIFICATION')
  const finished = queue.length === 0 && !waiting
  if (finished !== useDemo.getState().finished) useDemo.setState({ finished })
}

export function startDemo(): () => void {
  const run = ++generation
  clock.setSpeed(useDemo.getState().speed)
  load()
    .then((r) => {
      if (run !== generation) return
      plan = makePlan(r)
      queue = []
      useStore.getState().reset()
      useDemo.setState({ recordedAt: r.recorded_at, finished: false })
      const start = clock.now()
      schedule(plan.engine, (t) => start + (t - plan!.offset))
      timer = setInterval(tick, TICK_MS)
    })
    .catch((err) => {
      console.error('replay failed to load', err)
      useStore.getState().setWsStatus('closed')
    })
  return () => {
    generation++
    if (timer) clearInterval(timer)
    timer = null
    queue = []
  }
}

let stopCurrent: (() => void) | null = null

export function runDemo(): () => void {
  stopCurrent?.()
  stopCurrent = startDemo()
  return () => {
    stopCurrent?.()
    stopCurrent = null
  }
}

export function restartDemo() {
  runDemo()
}

export function setDemoSpeed(speed: number) {
  clock.setSpeed(speed)
  useDemo.setState({ speed })
}

export async function demoVerify(id: string, decision: 'confirm' | 'reject'): Promise<{ id: string; status: string }> {
  const incident = useStore.getState().incidents[id]
  if (!plan || !incident || incident.status !== 'PENDING_VERIFICATION') {
    throw new DemoNotice('This alert has already been decided.')
  }

  const now = clock.now()
  if (decision === 'reject') {
    useStore.getState().applyMessage({ type: 'incident.updated', ts: new Date(now).toISOString(), payload: { id, status: 'REJECTED' } })
    return { id, status: 'REJECTED' }
  }

  const timeline = plan.dispatches.get(id)
  const recordedConfirm = plan.confirmedAt.get(id)
  if (!timeline || recordedConfirm === undefined) {
    throw new DemoNotice(
      'This is a repeat alert for an event that already has its own alert, so the recorded run has no dispatch for it. Dismiss it as a false alarm.',
    )
  }
  schedule(timeline, (t) => now + (t - recordedConfirm))
  tick()
  return { id, status: 'CONFIRMED' }
}
