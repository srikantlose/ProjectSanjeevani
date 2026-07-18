# Demo script (E10-T2)

Five-minute live demo, two back-to-back scenarios on one running system. This
is the exact sequence to rehearse, mapped from the storyline in `plan.md`
§1.5 to concrete operator actions. Pre-req: `scripts/preflight.py` all green
(see "Pre-flight" below) — if anything fails there, fix it before starting
the clock.

**Cast:** one operator at the keyboard (runs both engine processes, does the
two Confirm taps), one narrator (can be the same person) walking the audience
through the three open windows.

**Windows open, in this arrangement:** `/control` (operator console, where
the Confirm taps happen), `/dispatch` (Bengaluru map), `/hospital`
(pre-alert console). `scripts/run_demo.ps1` opens all three automatically.

---

## Pre-flight (do this before the audience is in the room)

```
venv\Scripts\python.exe scripts\preflight.py
```

All 6 checks must PASS: CUDA, ports 8000/5173 free, ffmpeg on PATH, all 26
demo-pair routes cached, tile cache non-empty, both scenario videos present.
If port 8000 or 5173 is occupied, find and stop whatever's holding it before
continuing — see `HANDOFF.md`'s do-not-touch section if that's ever port 8000
on the dev machine specifically (not the demo machine).

Then:

```
scripts\run_demo.ps1
```

This starts the API (8000), starts the dashboard (5173), and opens the three
browser windows above. Give it ~5s to settle, then confirm `/control` shows
`ws: open` (not `connecting`) before starting Beat 1.

---

## The 7 beats

**Beat 1 — Junction footage plays.**
Operator action: in a terminal, run
```
venv\Scripts\python.exe -m services.detection.engine --camera configs/cameras/junction_cam.yaml --api-base-url http://127.0.0.1:8000
```
Narrator: this is `cadp_0016.mp4` — a real CCTV clip, a bystander crowd
gathering around a bus-stop incident. Nothing on screen yet; the engine is
watching frame-by-frame in real time.

**Beat 2 — Incident flagged, "why" panel shows crowd clustering.**
Within ~25-30s (matches the measured `city_crowd_only` latency, see
`eval/results/`) a candidate appears on `/control`. Narrator: point at the
why-panel's per-signal bars — `crowd` is the one crossing its line, `collision`
stays low. This is the crowd-as-signal claim (plan.md §1.3.1) actually firing,
not narrated over a slide.

**Beat 3 — Severity triage.**
The candidate card shows its severity label and reasons text. Narrator: read
it aloud — this is generated at detection time, not looked up afterward.

**Beat 4 — Operator watches the evidence clip, taps Confirm.**
Operator action: click the candidate, watch the short evidence clip in the
WhyPanel, click **Confirm**. This is the *only* manual judgment call in the
whole demo — everything before and after this tap is automatic.

**Beat 5 — Dispatch, corridor, hospital, stopwatch.**
Switch focus to `/dispatch`: ambulance marker starts moving along a real
OSRM route on the real Bengaluru map. Switch to `/hospital`: a pre-alert card
appears with severity + live ETA. Back on `/control`, the incident's
stopwatch is frozen at the crash-to-dispatch time — narrate this number
explicitly (it's the headline metric of the whole project). Note: whether
any corridor junction actually flips GREEN depends on the route passing
within 30m of one of the 40 seeded signal junctions — see `HANDOFF.md`'s
known-issues entry; don't promise this beat live without having checked the
specific dispatch route in rehearsal.

**Beat 6 — Cut to the highway clip.**
Operator action: stop the first engine process (Ctrl+C), then run
```
venv\Scripts\python.exe -m services.detection.engine --camera configs/cameras/highway_cam.yaml --api-base-url http://127.0.0.1:8000
```
Narrator: same engine, same code, different mode config — this is
`cadp_batch2_0011_trim.mp4`, a real overturned lorry blocking a live highway
lane. The `stationary` signal (not `crowd`) is what fires here. Repeat Beats
2-5 for this scenario (one more Confirm tap, one more dispatch).

**Beat 7 — Closing: `/metrics`.**
Navigate to `/metrics`. Narrator: read the real numbers — `tpr`, `far`,
`mean_latency_by_scenario_type`, `crowd_vs_direct` split, `occlusion_robustness`
— off the actual dashboard, not a slide. Close by putting the measured
crash-to-dispatch time next to the 8-15 minute call-based baseline
(plan.md §1.5.7) — that comparison is the project's thesis in one number.

---

## Failure playbook (plan.md §14)

| Failure | Recovery |
|---|---|
| API process dies mid-demo | Restart it with the same command (`uvicorn services.api.main:app --port 8000`). The dashboard's WebSocket auto-reconnects on its own. Any dispatch that was mid-flight is lost, but a fresh candidate on either engine works normally afterward. |
| Network/tiles/routing unreachable | Should be invisible — map tiles and all 26 demo-pair routes are cached locally (`data/tile_cache/`, `data/routes/`). If a tile is visibly missing, it's one that was never prefetched; don't try to fix this live, just keep going, the incident/dispatch flow doesn't depend on tile rendering. |
| Engine process crashes (bad frame, codec issue) | Restart the same command. Losing a few seconds of playback is fine — the demo doesn't require the *whole* clip, just up to the point the candidate fires, which is well inside the first ~30s for both scenarios. |
| Anything else / catastrophic | Cut to the backup recording (see below) and keep narrating over it. Nobody in the audience should be able to tell whether they're watching live or the recording unless told. |

---

## Rehearsal (human-only, not done by this pass)

Per plan.md's E10-T2 acceptance: **rehearse the full 7-beat sequence at
least 5 times**, timing each run, before it's demo-ready. This needs a
person actually at the keyboard doing the Confirm taps and watching for
where timing drifts (engine startup lag, how long each candidate actually
takes to fire on this machine, whether a corridor junction lights up on the
specific dispatch routes drawn on rehearsal day) — none of that can be
verified by drafting this script alone.

After rehearsal 5 is clean, record one full flawless run (Win+G Game Bar or
OBS) as the backup video referenced in the failure playbook above. Don't
commit the recording file itself — note its actual path here once it exists:

**Backup recording path:** _(not yet recorded — fill in after rehearsal)_
