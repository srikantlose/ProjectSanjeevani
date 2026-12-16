// Records a real end-to-end run for the dashboard's hosted replay demo
// (apps/dashboard/src/lib/demo.ts).
//
// Plays both demo cameras through the detection engine into a running API,
// acts as the operator (watches each first alert for 10 s, confirms it,
// dismisses the repeat alerts for the same event), and saves every WebSocket
// message until both patients have been handed over at hospital (~20 min).
//
// Start the API on a fresh database first, then from the repo root:
//   node scripts/record_demo.mjs [--api http://127.0.0.1:8010] [--out apps/dashboard/public/demo/recording.json]
// Then build the media the replay serves: venv\Scripts\python.exe scripts\build_demo_assets.py

import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`)
  return i > -1 ? process.argv[i + 1] : fallback
}
const API = arg('api', 'http://127.0.0.1:8010')
const OUT = path.resolve(ROOT, arg('out', 'apps/dashboard/public/demo/recording.json'))
const PY = path.join(ROOT, process.platform === 'win32' ? 'venv/Scripts/python.exe' : 'venv/bin/python')
const CAMERAS = ['configs/cameras/junction_cam.yaml', 'configs/cameras/highway_cam.yaml']
const REVIEW_MS = 10000 // how long the operator watches the evidence clip before deciding

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a)

const t0 = Date.now()
const events = [] // { t, msg }: t is ms since t0, when the message arrived
const decisions = [] // { t, id, decision }
const scenarios = [] // { camera, start_t, end_t }
const primaries = [] // incident ids the operator confirmed

const get = async (p) => (await fetch(API + p)).json()

async function verify(id, decision) {
  const t = Date.now() - t0
  const res = await fetch(`${API}/api/incidents/${id}/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ decision }),
  })
  decisions.push({ t, id, decision })
  log('verify', id, decision, res.status)
}

function waitFor(pred, timeoutMs) {
  return new Promise((resolve, reject) => {
    const start = Date.now()
    const iv = setInterval(() => {
      const hit = events.find((e) => pred(e.msg))
      if (hit) {
        clearInterval(iv)
        resolve(hit.msg)
      } else if (Date.now() - start > timeoutMs) {
        clearInterval(iv)
        reject(new Error('timed out waiting for a message'))
      }
    }, 200)
  })
}

function runEngine(camera) {
  const proc = spawn(PY, ['-u', '-m', 'services.detection.engine', '--camera', camera, '--api-base-url', API], { cwd: ROOT })
  proc.stdout.on('data', (d) => {
    for (const line of String(d).split('\n')) if (/candidate/.test(line)) log('engine', line.trim())
  })
  return new Promise((resolve) => proc.on('exit', resolve))
}

async function scenario(camera) {
  const known = new Set(events.filter((e) => e.msg.type === 'incident.new').map((e) => e.msg.payload.id))
  const start_t = Date.now() - t0
  const done = runEngine(camera)
  const first = await waitFor((m) => m.type === 'incident.new' && !known.has(m.payload.id), 5 * 60000)
  log('first alert', first.payload.id, first.payload.severity)
  await sleep(REVIEW_MS)
  await verify(first.payload.id, 'confirm')
  primaries.push(first.payload.id)
  log('engine exit', camera, await done)
  for (const inc of await get('/api/incidents')) {
    if (inc.status === 'PENDING_VERIFICATION') await verify(inc.id, 'reject')
  }
  scenarios.push({ camera, start_t, end_t: Date.now() - t0 })
}

const ws = new WebSocket(API.replace(/^http/, 'ws') + '/ws')
await new Promise((resolve, reject) => {
  ws.onopen = resolve
  ws.onerror = reject
})
ws.onmessage = (ev) => events.push({ t: Date.now() - t0, msg: JSON.parse(ev.data) })
log('connected to', API)

const snapshot = {
  hospitals: await get('/api/hospitals'),
  junctions: await get('/api/junctions'),
  metrics: await get('/api/metrics/summary'),
}

for (const camera of CAMERAS) await scenario(camera)
for (const id of primaries) {
  await waitFor((m) => m.type === 'incident.updated' && m.payload.id === id && m.payload.status === 'RESOLVED', 40 * 60000)
  log('handed over', id)
}
await sleep(2000)
ws.close()

fs.mkdirSync(path.dirname(OUT), { recursive: true })
fs.writeFileSync(OUT, JSON.stringify({ recorded_at: new Date(t0).toISOString(), t0, snapshot, scenarios, primaries, decisions, events }))
log('wrote', path.relative(ROOT, OUT), `${events.length} events`)
process.exit(0)
