# Report skeleton (E10-T3)

Chapter-by-chapter skeleton for the final report. Each section below has the
concrete facts/numbers already available from the build (pulled from
`PROGRESS.md`'s deviation log and the real E9 eval run) so the writing pass
is prose-and-argument, not fact-finding. Where a section still needs
original writing (related work summaries, ethics discussion, diagrams),
that's called out explicitly.

---

## 1. Introduction / Problem statement

- The core loop: Detect → Verify → Triage → Dispatch → Resolve (plan.md §1.2).
- The gap being addressed: golden-hour response time for road accidents in
  Indian traffic conditions, where the current baseline is a **call-based
  report chain (8-15 minutes)** before an ambulance moves at all (plan.md
  §1.5.7) — cite this baseline's source when writing (whatever the original
  project proposal cited it from).
- Scope discipline up front: this is a **working rehearsed demo + report**,
  not a production deployment (plan.md §1.1) — state the Build/Simulate/Describe
  split (§1.4) explicitly so a reader doesn't assume more than what's real.
- *To write:* 1-2 paragraphs motivating why automatic detection (vs. purely
  waiting on phone-in reports) matters specifically for two-wheeler/pedestrian
  incidents, which is where this project's own signal design is aimed.

## 2. Related work

- *To write from scratch* — no existing notes in this repo to pull from.
  Needs: prior automatic accident-detection work (dashcam-based anomaly
  detection literature — UCF-Crime/CCD/DoTA's own papers are a natural
  starting point since their datasets were used directly, see §6 below),
  crowd-behavior-as-signal (if any prior art exists — this project's framing
  of *bystander clustering* as a primary detection signal rather than a
  post-hoc annotation is one of its two novel claims per plan.md §1.3, worth
  checking how novel that framing actually is in the literature before
  claiming it as such in the report).
- CADP's own paper (Shah et al., ACM MM 2018/2019, arXiv 1809.05782) and
  CCD's paper (Bao et al., ACM MM 2020) are natural citations since their
  datasets are the actual evaluation data (§6/§7 below) — read both before
  writing this section, not just cite them.

## 3. System architecture

- Five pieces, each a real running component (not simulated): detection
  engine (`services/detection/`), FastAPI backend + SQLite
  (`services/api/`), React/Vite dashboard (`apps/dashboard/`), simulators
  (ambulance mover / corridor / hospital pre-alert, `services/api/sim/`),
  offline eval harness (`eval/`).
- Config system: mode-level YAML (`configs/modes/{city,highway}.yaml`) deep-
  merged with per-camera override YAML (`configs/cameras/*.yaml`) — this is
  the mechanism that let two real, very different clips (a bus-stop crowd
  scene and a highway lorry wreck) run through the *same* signal/fusion code
  with only config changes, no branching logic. Worth a small architecture
  diagram: mode YAML → camera YAML overrides → `load_engine_config` →
  engine.
- Signal fusion (`services/detection/fusion.py`): weighted sum of five
  per-signal scores against a `candidate_threshold`, OR any single signal
  crossing its own `min_score` as an independent override rule. This
  override-rule mechanism is what let `crowd` alone (0.8, GATE-A) and
  `stationary` alone (0.85-0.9, GATE-B) each independently trigger a
  candidate without needing the weighted sum to cross threshold too — worth
  explaining clearly, it's the mechanism behind both live gates.
- *To write:* one system diagram (five components + data flow: video →
  engine → API → dashboard, plus engine → simulators → dashboard on
  confirm), and a sequence diagram for the Detect→Resolve loop matching the
  demo beats in `docs/demo_script.md`.

## 4. Novel signals

Two claims (plan.md §1.3):

**4.1 Crowd-as-signal** (`services/detection/signals/crowd.py`) — DBSCAN
clustering of pedestrian centroids inside the road ROI; fires at 0.5 when a
cluster gains ≥4 members within 8s, boosted to 0.8 once new members' motion
converges on the cluster centroid. Live-verified (GATE-A, `cadp_0016.mp4`):
`crowd` reaches 0.8 while `collision` stays at its pending 0.6 tier — i.e.
the direct-collision signal alone is *not* sufficient in this scene, and
crowd clustering is what actually carries the detection. This is the
concrete evidence for the "fires when the impact itself is occluded" claim
(§1.3.1) — cite the exact GATE-A numbers here, not just the mechanism.

- **Honest limitation worth including, not hiding:** a real bug was found
  and fixed during GATE-A calibration — the original clustering logic had no
  way to distinguish "a bystander crowd that's stopped to look" from
  "pedestrians converging at a crosswalk and walking through," and false-
  fired on the latter. Fixed by requiring the cluster's mean speed to drop
  below a threshold before growth counts, and changing the convergence check
  from instantaneous velocity to net displacement since joining. This is a
  legitimate finding about what "crowd-as-signal" needs to actually
  discriminate incidents from ordinary pedestrian traffic — worth a
  paragraph, not just a footnote.

**4.2 Rider-down + severity triage** (`services/detection/signals/rider_down.py`,
`services/detection/severity.py`) — sustained lying-aspect detection (>1.3
aspect ratio, ≥2s) correlated against a nearby motorcycle/bicycle's own
stored impact-event timestamp (velocity drop or aspect change) within a 3s
window; `PoseConfirmedRiderDownSignal` boosts 0.85→0.95 using a pose model
on the person crop. Severity assessment is a deterministic rule table over
signal scores + track classes, computed at detection time (not a
post-processing pass) — this is what lets the operator see "rider down —
HIGH" the moment a candidate appears (demo Beat 3).

- **Honest limitation:** the demo's own live GATE-A feed (`cadp_0016.mp4`)
  is a bus/pedestrian incident, not a motorcycle one — `rider_down`
  structurally can't engage on it (`VEHICLE_CLASSES` is motorcycle/bicycle
  only), so its fusion weight on that camera is set near-zero (0.10) and
  documented as such in `junction_cam.yaml`. The signal is real and tested
  (synthetic fixtures + the eval manifest's `city_riderdown_occluded` rows),
  but the *live* demo doesn't exercise it end-to-end the way it exercises
  crowd — worth stating plainly rather than implying otherwise.

## 5. Simulation design

- Ambulance dispatch: nearest-ambulance selection + real OSRM routing on the
  actual Bengaluru road network (not synthetic geometry) — routes prefetched
  and cached (`data/routes/`, 26 demo-pair GeoJSONs) so the live demo doesn't
  depend on OSRM's public server being reachable during the actual
  presentation.
- Green corridor: junction signal-state sequencing along the route, `GREEN`
  within `PROXIMITY_M` of a seeded OSM junction node, reverting `DEFAULT`
  10s after the ambulance passes.
- Hospital pre-alert: haversine-nearest selection with a trauma-level
  preference rule (nearest trauma-1 hospital preferred if within 1.5x the
  absolute-nearest distance, for HIGH severity only), one alert fired on
  AT_SCENE.
- **Known simulation-fidelity gap, worth stating directly in the report**:
  the seeded junction set is only 40 sparsely-sampled OSM nodes across the
  whole Bengaluru bbox; the real Trinity Circle dispatch route's nearest
  seeded junction was measured at 285m, outside the default 30m corridor-
  trigger radius. This means the green-corridor effect is not guaranteed
  visible on every dispatch route as currently seeded — a real deployment
  would need either denser junction sampling or a signal-preemption
  integration (see `future_work.md`) rather than relying on incidental
  proximity to a sparse seed list.

## 6. Evaluation

Real numbers from `eval/results/` (full manifest run, 22 rows: 7 positive
across `city_collision`/`city_crowd_only`/`highway_stationary`, 15 negative):

| Metric | Value |
|---|---|
| TPR (true positive rate) | 0.286 (2/7) |
| FAR (false alarm rate) | 0.0 (0/15) |
| Mean latency, `city_crowd_only` | 26.76 s |
| Mean latency, `highway_stationary` | 19.76 s |
| Crowd-assisted TPR (n=1) | 1.0, mean latency 26.76 s |
| Direct-only TPR (n=6) | 0.167, mean latency 19.76 s |
| Occlusion robustness | 0 |

- **The TPR number needs to be explained, not just reported** — it is
  correct output, not a bug (see `PROGRESS.md`'s E9-T1 deviation-log entry
  for the full root-cause chain). Short version for the report: the shared
  `junction_cam.yaml` collision override (`stationary_duration_s`
  3.0→45.0), tuned specifically to stop GATE-A's live demo clip from
  false-confirming on ordinary stopped city traffic, structurally requires
  45s of post-impact stillness to escalate — every collision-only clip in
  the manifest (`ccd_crash_0001/4/5.mp4`, `cadp_0001.mp4`) is 5-12.5s long,
  shorter than the requirement regardless of detection quality. This is a
  genuine, reportable **per-camera calibration trade-off**: a threshold set
  tuned to make one real live demo reliable does not generalize to a
  different incident type on the same physical camera without either
  per-incident-type sub-profiles or a less aggressive collision
  desensitization. State this as a finding, not an apology — a 0% false
  alarm rate against 15 real negative clips, paired with a known, explained
  reason for the miss rate, is a more credible result than an unexplained
  high TPR would be.
- **`occlusion_robustness: 0`** — no manifest row currently carries an
  `_occluded`-suffixed `scenario_type` with a fired candidate (the one
  occluded-style clip on hand, `cadp_0024.mp4`, produces zero candidates at
  all — its mid-clip zoom collapses detection density, documented in
  `PROGRESS.md`'s E8-T2/T3 entry). State this plainly: the metric exists and
  is wired correctly, but the current manifest doesn't yet contain a clip
  where an occluded scenario *does* fire, so there's nothing positive to
  report on this axis yet — a real limitation of the available footage, not
  the metric implementation.
- **Crowd-assisted vs. direct-only split (n=1 vs. n=6)** — read this
  cautiously in the report: the single crowd-assisted row is GATE-A's own
  clip, so `tpr=1.0` there is confirmatory (it's a clip the system was
  explicitly calibrated against, per the honest methodology already
  documented for `cadp_0016`/`cadp_batch2_0011_trim`), not independent
  validation. Don't overstate this split's statistical weight given n=1.

### 6.1 System performance (measured 2026-07-18)

Timing/throughput figures, measured directly on the dev machine (RTX 4060).
Distinct from the detection-quality metrics above.

| Metric | Value | How measured |
|---|---|---|
| Detector throughput | **72.8 FPS** (13.7 ms/frame) | `Detector.track()` (YOLO11s@960 + ByteTrack) over 120 real 1280×720 frames, steady-state after a 15-frame warmup (excludes model load / CUDA init) |
| Dispatch latency | **~0.88 s** mean (814–938 ms, n=5) | Wall-clock of the `POST /verify` (confirm) round-trip, which synchronously does nearest-ambulance selection + OSRM route resolution + hospital pre-alert before returning `DISPATCHED`; real routes of 129–566 points |
| Detection latency | 19.8 s (highway stalled-vehicle), 26.8 s (city crowd) | event onset → first flagged candidate; consistent with the mean-latency rows above |
| Crash-to-dispatch (machine-side) | **~21 s** highway / ~28 s city | detection latency + dispatch latency; **excludes** the operator's confirm tap (near-instant in the demo but a real human step) |

- **Framing for the report:** the headline comparison is crash-to-dispatch
  (~21 s) vs the **8–15 min call-based baseline** (§1) — roughly **20–40×
  faster**. State the scope honestly: this is machine detection + automated
  dispatch with one operator confirm in between; it does not include
  real-world ambulance travel time (that's separately simulated on the map).
- **The ~20 s detection latency is deliberate, not a ceiling.** The
  stationary signal requires 8–20 s of sustained evidence before it fires
  (`min_duration_s`/`ramp_full_duration_s` in the mode YAML) — that latency
  is *why* the false-alarm rate is 0%, so present it as a precision/latency
  trade-off, not a performance limit.
- **Throughput has ~7× real-time headroom**: the pipeline is *run* at a 10
  FPS processing cadence for real-time playback, while the detector sustains
  72.8 FPS — i.e. one GPU has margin to spare (headroom for higher-rate
  processing or multiple concurrent feeds). Report it as sustained throughput
  / headroom, not as the operating frame rate.
- **`crash_to_dispatch_s` in the eval summary JSON is still `null`** — it is
  reserved for a full timed *human-in-the-loop* rehearsal (E10-T2, ≥5 runs),
  which hasn't happened. The ~21 s above is a single automated timed
  measurement of the machine path, sufficient for the report's baseline
  comparison but not a substitute for the rehearsal figure. Fill the JSON
  field from the rehearsal when E10-T2 is run.

## 7. Near-miss study (E9-T3)

*Blocked as of this skeleton being written* — needs the user's sign-off on
UA-DETRAC (or an alternative) as the long-form footage source per
`docs/data_checklist.md` §5. Once E9-T3 runs, fill in: conflict counts by
movement-type pair (pedestrian-vehicle / two-wheeler-vehicle /
vehicle-vehicle), the PET-proxy methodology (`eval/near_miss/conflicts.py`),
and at least one illustrative near-miss example with a grid-cell/timestamp
trace. This chapter is currently a placeholder.

## 8. Ethics

*To write from scratch.* Topics that should be covered, given what's
actually built:
- Real accident footage (CADP/CCD/UCF-Crime) used under each dataset's own
  research/non-commercial terms — state the terms explicitly per source
  (see `docs/data_checklist.md`'s per-source access notes), don't just say
  "used responsibly."
- Surveillance/privacy implications of always-on crowd/pose detection in a
  real deployment (this project only ever ran against pre-recorded clips
  and a simulated dispatch layer, never live camera feeds or real patient
  data — say this plainly, it's a real and relevant scope boundary).
- False-alarm cost in a real deployment context (unlike this project's
  offline FAR of 0.0 on 15 clips, a live deployment's false-alarm cost is an
  operator-attention/trust cost, not just a metric — worth a paragraph on
  why the one-tap human Confirm step exists at all, i.e. this system never
  auto-dispatches).

## 9. Future work

See `docs/future_work.md` for the full "Describe" bucket (112/108
integration, live police feeds, signal-preemption hardware, FIR/insurance
automation, citizen apps, statewide rollout) plus items surfaced during the
actual build (per-incident-type calibration profiles, denser junction
seeding, occlusion-robustness footage gap). Summarize the highest-priority 3
here in the report body; the full list lives in the linked doc so it
doesn't bloat the report itself.

---

## Appendix candidates (pull from PROGRESS.md as needed)

- Full deviation log (already exists, `PROGRESS.md`) — likely too long to
  include verbatim; extract the handful of genuinely reportable findings
  (crowd-signal bug fix, TPR root cause, ROI-zoom probe methodology) as
  named appendix entries rather than reproducing the whole log.
- `docs/demo_script.md` (E10-T2) as an appendix — shows the actual rehearsed
  operator sequence, useful for a reader who wants to know exactly what was
  live vs. staged.
