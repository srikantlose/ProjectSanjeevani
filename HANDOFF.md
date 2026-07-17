# HANDOFF — Project Sanjeevani

Session handoff for a fresh agent. Assumes you can read the code but know nothing
about prior decisions. This covers the **active work stream only**. For overall
status see `PROGRESS.md`; for the task spec see `plan.md`. Branch: `main`.

---

## Current objective

**Epic E8 (GATE-A and GATE-B) is fully cleared.** Both demo scenarios run
end-to-end against real footage. Next up is **E9 (Evaluation)**, starting with
E9-T1 (offline eval runner against `data/manifests/eval_manifest.csv`, which
now has real rows for 4 positive `scenario_type`s + negatives).

---

## State of play

**Done (this session):**
- E8-T4 / **GATE-B cleared end-to-end** with real footage. Full chain verified
  live: engine → API POST → single Confirm → `DISPATCHED` with a real
  ambulance (`amb_05`)/hospital (MS Ramaiah Memorial Hospital)/OSRM route.
- Disk was found to have only ~672MB free at the start of this session
  (unrelated to this project — the drive was nearly full from other
  unrelated user files); user freed space mid-session before extraction work
  resumed.
- Extracted the 38 CADP zip members skipped in E8-T1 for disk-budget reasons,
  into a new `data/raw/cadp_batch2/` (kept separate from `data/raw/cadp/` —
  see "Conventions" below for why). Normalized to `data/processed/cadp_batch2_0001..0038.mp4`.
- Reviewed via tiled contact sheets; found a real overturned-lorry highway
  incident in `cadp_batch2_0011` (raw `l_eiP8sk_KQ.mp4`). Source clip is an
  edited UK-police-documentary compilation with hard scene cuts, not a single
  continuous feed — trimmed to the clean single-take excerpt between two cuts:
  `data/processed/cadp_batch2_0011_trim.mp4` (raw-file seconds 355.5–468.0,
  ~112.5s, standard 1280x720/25fps/crf23 encode).
- `configs/cameras/highway_cam.yaml` → real clip wired in, full-frame
  `live_lane` ROI (deliberate — see inline comment, a real in-clip camera
  zoom makes a tight polygon risky), `collision` signal overrides applied
  (same false-positive fix already used on `junction_cam.yaml`).
- `configs/scenarios/scenario2.yaml` → `gt_event_time_s: 0.0` (honest value —
  the excerpt starts right after the crash, not mid-incident; see PROGRESS.md
  deviation log for the reasoning).
- `data/manifests/eval_manifest.csv` — new `highway_stationary` row.
- `PROGRESS.md` deviation log has the full GATE-B writeup (E8-T4 entry).
- All **101 tests pass**.

**Not started:** E9 (eval), E10 (polish/demo). E10-T5 (styling) is blocked on
user design specs — do not start it.

---

## Active thread — what to do next

No open thread in this work stream — E8 is done. Natural next step is **E9-T1**
(eval runner): batch-run the engine (headless) against every row in
`data/manifests/eval_manifest.csv`, score against `gt_label`/`gt_event_time_s`,
compute the metrics plan.md §11 specifies (TPR, FAR, occlusion robustness,
mean latency by scenario type). The manifest currently has rows for
`city_collision` (x3), `city_negative` (x15), `city_crowd_only`,
`city_riderdown_occluded`, and `highway_stationary` — 5 distinct
`scenario_type`s across 21 rows, well past the original ≥15-rows/≥2-positive-
types pause point.

Also available as unreviewed inventory if E9 needs more rows: 55 unused CADP
clips from the original E8-T1 batch (`data/processed/cadp_0002..0058.mp4`,
minus the 3 already in the manifest) plus 37 unused clips from this session's
batch 2 (`cadp_batch2_0001..0038.mp4`, minus `_0011_trim`).

---

## Decisions and rationale (do not relitigate)

- **GATE-B clip (`cadp_batch2_0011_trim.mp4`) starts after the incident, not
  before it.** The source is an edited TV-documentary-style compilation with
  hard scene cuts; the actual moment of impact is never shown on camera. The
  clip was trimmed to the clean continuous take that begins right as the cut
  reveals the already-overturned lorry. `gt_event_time_s=0.0` reflects this
  honestly — don't "fix" it to a later timestamp, there is no earlier
  in-frame moment to point to.
- **`highway_cam.yaml`'s `live_lane` ROI is full-frame, not hand-drawn.** The
  source clip has a real in-clip camera zoom-out (~t=65-85s) that shifts the
  wreck's on-screen position/scale substantially. A tight polygon risked
  losing the tracked vehicle's centroid mid-zoom (resetting its stationary
  timer). Empirically probed end-to-end (frame-by-frame signal scoring) to
  confirm the signal survives the zoom at full-frame — don't narrow this ROI
  without re-probing.
- **`data/raw/cadp_batch2/` is intentionally a separate directory from
  `data/raw/cadp/`, not merged.** `scripts/make_clips.py` numbers output
  files by re-sorting the *entire* source directory alphabetically on every
  run. Merging the new raw files into `data/raw/cadp/` and re-running would
  silently renumber the already-calibrated `cadp_0016.mp4` (GATE-A's live
  feed) and `cadp_0024.mp4` (kept for offline eval). Never merge these
  directories; if more CADP footage needs pulling in later, keep using new
  `cadp_batchN/` directories.
- **`highway_cam.yaml` needed the same `collision` signal override already
  documented on `junction_cam.yaml`** (`stationary_duration_s` 3.0→45.0,
  `velocity_drop_threshold` 15.0→25.0). This clip's lane closure causes real
  hard braking/queuing that otherwise false-confirms as vehicle-vehicle
  collisions. This is the second camera to need this exact fix — if a third
  ever does, consider whether it should just be the `highway.yaml`/`city.yaml`
  mode default instead of a per-camera override.
- **Port 8000 was NOT used for API testing** (same as GATE-A) — unrelated
  pre-existing processes from another project. Used **8010** instead, killed
  cleanly after verification (PID confirmed via `netstat`, not a blind kill).

---

## Known issues / blockers

- **Green-corridor may be invisible in the live demo** (flagged E7-T5, not
  fixed): `CorridorController.PROXIMITY_M = 30.0`
  (`services/api/sim/corridor.py`), but the nearest of the 40 seeded OSM
  signal junctions to the real Trinity Circle dispatch route was **285m**
  away. Unless the demo scenarios are routed past a junction actually on the
  seeded list, or `PROXIMITY_M`/junction density is revisited, the corridor
  effect won't show. Decide during E10 demo staging.
- No failing tests. No other known bugs.

---

## Conventions in play

- **All per-clip calibration goes in the camera YAML's `overrides:` block**,
  deep-merged over the mode YAML by `load_engine_config`
  (`services/detection/config.py`). Never edit `configs/modes/{city,highway}.yaml`
  for one clip. Every override is documented inline with a one-line reason.
- **Signal thresholds are constructor kwargs** (defaults = module constants).
- Clips normalized to 1280×720 / 25fps / H.264 crf23 via
  `scripts/make_clips.py`, named `{source}_{index:04d}.mp4`. **Never merge new
  raw files into an existing source directory that already has calibrated
  clips referenced elsewhere** — use a new `{source}_batchN/` directory
  instead (see Decisions above).
- Dataset video is **gitignored** (`data/raw/`, `data/processed/`) —
  licensing. Never commit clips. Only manifest CSV + configs are tracked.
- Diagnostic/probe scripts go in the **scratchpad**, never committed. For
  verifying a signal will actually fire against real footage before wiring it
  into configs, a standalone probe script that runs the real
  detector/tracker/signal pipeline frame-by-frame and logs raw scores (rather
  than eyeballing frames and guessing) is much more reliable — used for both
  GATE-A (detection-density sweeps) and GATE-B (stationary-signal scoring
  through a camera zoom) this way.

---

## How to verify

Run from project root. Python is `venv/Scripts/python.exe` (Windows).

```bash
# Full test suite — expect "101 passed"
venv/Scripts/python.exe -m pytest -q

# GATE-B headless engine run over real footage — expect 7 candidates
# (6 MEDIUM "stalled vehicle in live lane" + 1 HIGH with a residual
# collision reading), all driven by the stationary signal (0.85-0.9)
venv/Scripts/python.exe -m services.detection.engine \
  --camera configs/cameras/highway_cam.yaml --headless --debug-overlay

# Full live chain (what GATE-A/-B actually require). Use port 8010, NOT 8000.
venv/Scripts/python.exe -m uvicorn services.api.main:app --port 8010 &   # start API
venv/Scripts/python.exe -m services.detection.engine \
  --camera configs/cameras/highway_cam.yaml --api-base-url http://127.0.0.1:8010
curl -s http://127.0.0.1:8010/api/incidents          # 7 incidents, PENDING_VERIFICATION
curl -s -X POST http://127.0.0.1:8010/api/incidents/<id>/verify \
  -H "Content-Type: application/json" -d '{"decision":"confirm"}'
# -> {"status":"DISPATCHED"}; GET that incident shows a dispatch{} block with
#    ambulance_id, hospital_name, eta_seconds, route[]
```

**Cleanup after any live run:** kill your uvicorn (find its PID via
`netstat -ano | grep :8010`, don't touch port-8000 processes), and
`rm -f junction_cam_debug.mp4 highway_cam_debug.mp4 data/sanjeevani.db data/queue/pending_incidents.jsonl`
plus clear `data/clips/*` — these are generated, gitignored, and should not
be committed.

---

## Do-not-touch

- **Port 8000 processes** (unrelated other project). Not ours. Use 8010+.
- **`configs/modes/city.yaml` / `highway.yaml`** — mode-level defaults.
  Per-clip tuning belongs in camera `overrides`, not here.
- **`cadp_0024.mp4`'s manifest row** — intentionally kept for offline eval
  despite being dropped as the live GATE-A feed.
- **`data/raw/`, `data/processed/`** — gitignored copyrighted dataset video.
  Never `git add` these. Never merge new raw files into an existing
  already-calibrated source directory (see Conventions above).
- **The crowd-signal settling/convergence logic** (landed for GATE-A) and the
  **`live_lane` full-frame ROI + collision overrides on `highway_cam.yaml`**
  (landed for GATE-B) are both test-locked/probe-verified — read the relevant
  PROGRESS.md deviation-log entry before changing either.
- **Attribution:** per repo convention, no AI-attribution/co-author trailers
  in commits, PRs, or code comments.
