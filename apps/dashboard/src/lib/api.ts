import type { Incident } from '../types/events'
import { demoData, demoVerify, IS_DEMO } from './demo'

// Defaults to the demo port. Set VITE_API_BASE (e.g. http://127.0.0.1:8010)
// when 8000 is taken on a dev machine. The replay demo has no API: its media
// is served from public/demo, so paths built on API_BASE land there.
export const API_BASE: string = IS_DEMO ? '/demo' : (import.meta.env.VITE_API_BASE ?? 'http://localhost:8000')

// The API proxies and caches OSM tiles for the live demo; the hosted replay
// loads them from OpenStreetMap directly.
export const TILE_URL = IS_DEMO ? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png' : `${API_BASE}/tiles/{z}/{x}/{y}.png`

export interface HospitalRecord {
  id: string
  name: string
  lat: number
  lon: number
  trauma_level: number
}

export async function fetchIncidents(): Promise<Incident[]> {
  if (IS_DEMO) return [] // the replay starts from an empty board
  const res = await fetch(`${API_BASE}/api/incidents`)
  if (!res.ok) throw new Error(`fetchIncidents failed: ${res.status}`)
  return res.json()
}

export async function fetchHospitals(): Promise<HospitalRecord[]> {
  if (IS_DEMO) return demoData.hospitals()
  const res = await fetch(`${API_BASE}/api/hospitals`)
  if (!res.ok) throw new Error(`fetchHospitals failed: ${res.status}`)
  return res.json()
}

export interface JunctionRecord {
  id: string
  name: string
  lat: number
  lon: number
}

// Junctions are static seed data shared by the map and the corridor list, so
// one request serves both; a failed request is dropped so the next call retries.
let junctionsRequest: Promise<JunctionRecord[]> | null = null

export function fetchJunctions(): Promise<JunctionRecord[]> {
  junctionsRequest ??= IS_DEMO
    ? demoData.junctions()
    : fetch(`${API_BASE}/api/junctions`).then((res) => {
        if (!res.ok) throw new Error(`fetchJunctions failed: ${res.status}`)
        return res.json() as Promise<JunctionRecord[]>
      })
  junctionsRequest.catch(() => {
    junctionsRequest = null
  })
  return junctionsRequest
}

export async function verifyIncident(id: string, decision: 'confirm' | 'reject'): Promise<{ id: string; status: string }> {
  if (IS_DEMO) return demoVerify(id, decision)
  const res = await fetch(`${API_BASE}/api/incidents/${id}/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ decision }),
  })
  if (!res.ok) throw new Error(`verifyIncident failed: ${res.status}`)
  return res.json()
}

export async function fetchMetricsSummary(): Promise<Record<string, unknown>> {
  if (IS_DEMO) return demoData.metrics()
  const res = await fetch(`${API_BASE}/api/metrics/summary`)
  if (!res.ok) throw new Error(`fetchMetricsSummary failed: ${res.status}`)
  return res.json()
}
