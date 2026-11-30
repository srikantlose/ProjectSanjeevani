# HANDOFF — Project Sanjeevani

Session handoff for a fresh agent. Assumes you can read the code but know nothing
about prior decisions. This covers the **active work stream only**. For overall
status see `PROGRESS.md`; for the task spec see `plan.md`. Branch: `main`.

---

## Current objective

**E8 (GATE-A/B), E9-T1, E9-T2, E10-T1, the scriptable half of E10-T2/T3,
E9-T3's code, and now E10-T5 (styling pass) are all done.** What's left
needs either a human physically downloading footage or physically at the
keyboard for rehearsal — see "Active thread" below.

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

**Done (this session, continued):**
- E9-T1 / **eval runner built and run against the real manifest**: `eval/metrics.py`
  (pure functions), `eval/run_eval.py` (CLI), `tests/test_eval_metrics.py` (8
  tests). `services/detection/engine.run()` gained a `source_video_override`
  kwarg so one camera config can be evaluated against many different clips.
  First real run: **TPR 0.286 (2/7), FAR 0.0 (0/15)** — see PROGRESS.md's
  E9-T1 deviation-log entry for why this is correct, honest output and not a
  bug (short-decisive: `junction_cam.yaml`'s collision override needs 45s of
  post-impact stillness to confirm, which no collision-only clip in the
  manifest is long enough to provide).
- E9-T2 / **metrics wiring done**: `eval/run_eval.py` now inserts a real
  `eval_runs` row after every run. `GET /api/metrics/summary` and the
  `/metrics` dashboard view both live-verified serving real numbers
  (screenshot via Playwright; `API_BASE` was temporarily pointed at 8010 for
  this one check since it's hardcoded to the occupied port 8000, then
  reverted).
- E10-T1 / **preflight + run_demo.ps1 done**: `scripts/preflight.py` (6
  checks: CUDA, ports 8000/5173 free, ffmpeg, all 26 demo-pair routes cached,
  tile cache non-empty, both scenario videos exist) run live -- 5/6 pass, the
  6th (port 8000) correctly fails on this machine (the unrelated pre-existing
  process). `scripts/run_demo.ps1` written and syntax-checked but **not
  executed end-to-end** here (would bind port 8000). All **114 tests pass**.

**Done (this session, continued further):**
- E10-T2 (scriptable half) / **`docs/demo_script.md` written**: 7 beats from
  plan.md §1.5 mapped to exact operator actions (terminal commands, which
  window to watch, what to narrate) + the §14 failure playbook as a table.
  Its own "Rehearsal" section explicitly flags that the ≥5x rehearsal and
  backup-video recording are NOT done (need a human at the keyboard) and
  leaves a blank line for the recording's path once it exists.
- E10-T3 / **`docs/report_skeleton.md` + `docs/future_work.md` written**:
  9-chapter skeleton with real E9-T1 numbers filled in directly from
  `eval/results/20260717T191131Z.json` (not placeholders), each number
  annotated with what it honestly means (TPR miss root cause,
  occlusion_robustness=0 being a footage gap not a bug, the n=1 crowd-
  assisted split's weak statistical weight). `future_work.md` covers both
  the original six "Describe" bucket items (plan.md §1.4) and four
  build-surfaced findings (per-camera calibration trade-off, junction
  seeding density, occlusion footage gap, untested pose-confirmation path).
  Related work / ethics / diagrams are flagged "to write from scratch" —
  no fabricated literature content.

**Done (this session, continued further still):**
- E9-T3 (code half) / **`eval/near_miss/conflicts.py` built and
  live-verified**: reuses `Detector`+`TrackHistoryBuilder`+`VideoSource`
  directly (no signals/fusion/evidence), grids the camera's road/live_lane
  ROI into a `--grid`x`--grid` mesh, logs a conflict when two different
  tracks share a cell within `--window-s` with at least one moving,
  deduplicates per track pair within `--dedupe-s`, and writes
  `{video_stem}_conflicts.csv` / `_heatmap.png` / `_study.md` under
  `eval/near_miss/results/` (gitignored, same as `eval/results/`). 14 new
  tests (`tests/test_near_miss_conflicts.py`), plus a real end-to-end CLI
  run against `vtest.avi` (42 conflicts found, all correctly
  `pedestrian-pedestrian` since that clip has no vehicles). Caught and fixed
  a real bug during that live run: the study.md honesty note's `§` character
  was being written in the platform's default cp1252 encoding on Windows
  (invalid UTF-8) — fixed with explicit `encoding="utf-8"` on both file
  writes. **128 tests pass** (114 + 14 new).
- `docs/data_checklist.md` §5 updated: **user confirmed UA-DETRAC on
  2026-07-18** — the checklist now has the exact download → `make_clips.py`
  → CLI-invocation steps rather than a pending confirmation ask.

**Done (this session, continued yet further):**
- E10-T5 / **dashboard styling pass, applied**: user provided 4 Material
  Design 3 HTML template screens (with freedom over layout/placement, only
  the visual language had to match); confirmed via `AskUserQuestion`:
  self-hosted fonts, light+dark toggle, functional-shell-only. Full M3
  design-token translation into Tailwind v4's `@theme` (`src/index.css`), a
  derived dark palette (see PROGRESS.md's E10-T5 entry for the M3
  fixed/inverse-token derivation method — not guessed), new
  `src/components/AppShell.tsx` (top bar + side nav + theme toggle) and
  `src/lib/display.tsx` (severity/status/ambulance-state/corridor-state →
  tone mappings + Badge/Card/StatCard primitives), and a full restyle of all
  4 views + 8 components using only their existing real data. `tsc --noEmit`
  + `vite build` clean, zero external font requests confirmed in the built
  output, live-verified in a real browser (both themes) against a real
  engine-posted/confirmed/dispatched incident. **128 tests still pass**
  (backend untouched). Standing memory `feedback_frontend_minimal` updated —
  no longer a blocker.

**Done (this session, continued yet further still):**
- E10-T4 / **IDD fine-tuning scaffold built** (stretch/optional):
  `scripts/finetune_idd.py` — VOC→YOLO converter + `data.yaml` generator +
  `train`/`val` wrappers, 10 tests (`tests/test_finetune_idd.py`). Adds an
  `autorickshaw` class to the existing 6 (the one documented COCO gap, §15),
  **experiment-only** — deliberately not wired into the demo, so GATE-A/B
  calibration is untouched (both user decisions, 2026-07-18). `runs/` and
  `data/idd_yolo/` gitignored. **Not runnable** until IDD is downloaded
  (academic registration) AND its annotation format is verified against the
  converter's assumptions — see `docs/data_checklist.md` §7. Full suite now
  **138 passed**.

**Not started (all human-gated):** E9-T3 (actual study run — needs footage on
disk), E10-T2 (rehearsal/recording), E10-T4 run (needs IDD download).

---

## Active thread — what to do next

Everything scriptable across E9/E10 is now done — E9-T3's code, E10-T5's
styling pass, and E10-T4's fine-tuning scaffold. Every remaining item is
gated on a human action (dataset download or physical rehearsal), none
closeable by an agent alone:
- **E9-T3 — needs a human to actually download footage.** `docs/data_checklist.md`
  §5 has the exact steps: grab 2-3 of the longest UA-DETRAC sequences into
  `data/raw/ua_detrac/`, run `scripts/make_clips.py --src data/raw/ua_detrac
  --out data/processed`, then
  `python -m eval.near_miss.conflicts --video data/processed/ua_detrac_0001.mp4
  --camera configs/cameras/junction_cam.yaml` per sequence. The module itself
  needs no further code changes — this is purely a data-acquisition step,
  same shape as E8-T1's original blocker.
- **E10-T2 rehearsal + recording**: needs a human physically running the
  demo ≥5x and recording one flawless pass. `docs/demo_script.md` (the
  script itself) is done and ready to rehearse from.
- **E10-T4 run** (stretch/optional, lowest priority): scaffold is built;
  needs the IDD download + a format-verification pass before the
  convert→train→val pipeline can run. `docs/data_checklist.md` §7 has the
  exact steps. Skippable entirely if time is short.

Also available as unreviewed inventory if E9 needs more manifest rows: 55
unused CADP clips from the original E8-T1 batch
(`data/processed/cadp_0002..0058.mp4`, minus the 3 already in the manifest)
plus 37 unused clips from this session's batch 2
(`cadp_batch2_0001..0038.mp4`, minus `_0011_trim`).

---

## Decisions and rationale (do not relitigate)

- **`eval/metrics.py`'s `far` is the standard False Alarm Rate** (fraction of
  negative clips that incorrectly fired), **not** the literal plan.md §11
  wording ("predicted negatives / negatives"), which taken literally is the
  true-negative rate — the opposite of what "FAR" means everywhere else in
  this domain. Treated as a spec typo, not followed literally.
- **`junction_cam.yaml`'s low collision TPR on short clips (`ccd_crash_*`,
  `cadp_0001.mp4`) is not a bug and should not be "fixed"** by loosening
  `collision.stationary_duration_s` back down — that override exists
  specifically to keep GATE-A's live demo (`cadp_0016.mp4`) from
  false-firing on ordinary stopped city traffic. This is a genuine
  per-camera-tuning trade-off, intentionally left as honest eval output (see
  PROGRESS.md's E9-T1 entry). If it needs addressing, the fix is a
  structural one (per-incident-type profiles), not a threshold tweak.
- **The dashboard's `API_BASE` (`apps/dashboard/src/lib/api.ts`) is hardcoded
  to `http://localhost:8000`, which this machine can't use for testing** (see
  do-not-touch). To live-verify any dashboard page against a real API, the
  established pattern is: temporarily point `API_BASE` at 8010, verify, then
  revert and confirm a clean `git diff` before moving on — same pattern
  E7-T6 used for a temporary `tick_interval_s` change. Don't leave this
  pointed at 8010.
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
- **`eval/near_miss/conflicts.py`'s speed threshold (5.0) is a raw smoothed
  px/frame magnitude, not a literal px/s value** — same as every other
  signal module (`crowd.py`'s `SETTLED_SPEED_PX`, `collision.py`'s
  `STATIONARY_SPEED_THRESHOLD`). `TrackState.velocity` is never actually
  divided by fps anywhere in this codebase; don't "fix" this module in
  isolation to use true px/s, it would make its threshold inconsistent with
  every other signal that reads the same field.
- **E10-T4's fine-tuned model is experiment-only, not for the demo** (user
  decision 2026-07-18). The class set is the existing 6 COCO names +
  `autorickshaw` (not a full IDD-taxonomy remap), so the signals and gate
  calibration stay valid. Don't wire the fine-tuned weights into
  `configs/cameras/*.yaml` without a full GATE-A/B re-verification — that's a
  separate, deliberately-deferred task. `scripts/finetune_idd.py`'s
  `IDD_CLASS_MAP` and VOC-XML assumptions are unverified against real IDD
  (format has shifted across releases) — verify before the first real run.
- **The dashboard's dark palette (`src/index.css`'s `:root.dark` block) is
  derived from M3 fixed/inverse token semantics, not invented from scratch
  and not copied from any template** (the user's templates only ever
  rendered light-mode hex values despite declaring `darkMode:"class"`).
  `X-fixed`/`X-fixed-dim`/`inverse-*` tokens are, by M3 definition, the same
  tone as it appears in the *other* scheme — e.g. light's `inverse-primary`
  literally IS dark's `primary`. Used those real anchors wherever the
  template supplied one; only the surface-elevation ladder and
  neutral-variant ramp were hand-built (M3 has no inverse token for those).
  If the user provides revised/official dark-mode hex values later, replace
  these derived ones rather than layering on top.
- **`src/lib/ws.ts`'s `WS_URL` is hardcoded to port 8000 independently of
  `API_BASE`** (`src/lib/api.ts`) — found while live-verifying E10-T5. Not a
  bug from that task and deliberately not refactored (behavior is out of
  scope for a styling pass) — but if `API_BASE` is ever pointed elsewhere for
  a live check, `WS_URL` needs the same temporary change or the WS status
  pill will show `closed` even though the API itself is reachable.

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
- **Dashboard styling now has a real design system (E10-T5)** — use the
  existing M3 tokens in `src/index.css` (`@theme` block) and the
  primitives/tone-mappings in `src/lib/display.tsx` (`Badge`, `Card`,
  `StatCard`, `severityDisplay`/`statusDisplay`/etc.) for any new dashboard
  UI, rather than reverting to unstyled markup or inventing new ad hoc
  classes. When writing a color class that needs to vary at runtime (e.g. a
  severity-dependent bar color), define the full literal class string in
  `display.tsx`'s `TONE` map — Tailwind's compiler only picks up classes it
  can find via static analysis of the source text, so a runtime
  `.replace()`/string-concatenation trick on a class name silently produces
  no CSS.

---

## How to verify

Run from project root. Python is `venv/Scripts/python.exe` (Windows).

```bash
# Full test suite — expect "138 passed"
venv/Scripts/python.exe -m pytest -q

# GATE-B headless engine run over real footage — expect 7 candidates
# (6 MEDIUM "stalled vehicle in live lane" + 1 HIGH with a residual
# collision reading), all driven by the stationary signal (0.85-0.9)
venv/Scripts/python.exe -m services.detection.engine \
  --camera configs/cameras/highway_cam.yaml --headless --debug-overlay

# Full live chain (what GATE-A/-B actually require). Use port 8010, NOT 8000.
venv/Scripts/python.exe -m uvicorn services.api.main:app --port 8010 &   # start API
# Dashboard against that API (it defaults to :8000):
#   cd apps/dashboard && VITE_API_BASE=http://127.0.0.1:8010 npx vite --host 127.0.0.1
venv/Scripts/python.exe -m services.detection.engine \
  --camera configs/cameras/highway_cam.yaml --api-base-url http://127.0.0.1:8010
curl -s http://127.0.0.1:8010/api/incidents          # 7 incidents, PENDING_VERIFICATION
curl -s -X POST http://127.0.0.1:8010/api/incidents/<id>/verify \
  -H "Content-Type: application/json" -d '{"decision":"confirm"}'
# -> {"status":"DISPATCHED"}; GET that incident shows a dispatch{} block with
#    ambulance_id, hospital_name, eta_seconds, route[]

# Offline eval runner over the full manifest — expect TPR ~0.286, FAR 0.0
# (see PROGRESS.md's E9-T1 entry for why TPR is honestly this low). Also
# inserts a real eval_runs row, so GET /api/metrics/summary + the /metrics
# dashboard view will serve these numbers on the next API start.
venv/Scripts/python.exe -m eval.run_eval

# Pre-flight check — expect 5/6 PASS on this machine (port 8000 correctly
# FAILs, see Do-not-touch)
venv/Scripts/python.exe scripts/preflight.py

# Near-miss conflict study (E9-T3) — module is code-complete; this runs against
# vtest.avi as a smoke check since no real UA-DETRAC footage is on disk yet.
# Once footage lands (see docs/data_checklist.md §5), swap in the real clip
# and configs/cameras/junction_cam.yaml or highway_cam.yaml.
venv/Scripts/python.exe -m eval.near_miss.conflicts \
  --video tests/fixtures/vtest.avi --camera configs/cameras/vtest_highway_test.yaml

# Dashboard type-check + build (E10-T5 styling) — both must be clean, and the
# build output must have zero external font requests (fonts are self-hosted)
cd apps/dashboard
npx tsc --noEmit
npx vite build   # then: grep -rl "fonts.googleapis\|fonts.gstatic" dist/ -> no matches
rm -rf dist      # don't commit the build output
```

**Cleanup after any live run:** kill your uvicorn (find its PID via
`netstat -ano | grep :8010`, don't touch port-8000 processes), and
`rm -f junction_cam_debug.mp4 highway_cam_debug.mp4 data/sanjeevani.db data/queue/pending_incidents.jsonl`
plus clear `data/clips/*` — these are generated, gitignored, and should not
be committed.

---

## Do-not-touch

- **Port 8000 processes** (unrelated other project). Not ours. Use 8010+.
  This also means `scripts/run_demo.ps1` can't be run end-to-end on this
  machine (it binds 8000 by design, matching the real demo port) — it was
  syntax-checked but not executed here. Don't "fix" this by changing its
  default port; the real deployment machine won't have this conflict.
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
