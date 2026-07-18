# Future work (the "Describe" bucket)

Per `plan.md` §1.4's scope discipline: ideas that come up during the build
land here, described in the report, never implemented as code. This file is
the running list. Split into the two things that actually generate future-
work items: the original scope-discipline bucket (defined up front, before
any code existed) and findings that came out of actually building and
calibrating the system (which turned out to motivate their own future-work
items, not originally anticipated).

---

## 1. Originally scoped "Describe" items (plan.md §1.4)

These were explicitly deferred to documentation from the start — never
attempted as code, no partial implementation exists.

- **112/108 integration.** Real deployment would need to interface with
  India's actual emergency-call infrastructure (112/108 dispatch), not
  operate as a parallel silo. Describe: what an integration point would
  look like (candidate handoff into the existing call-center workflow
  rather than a separate dashboard), not a design for building it.
- **Live police/traffic camera feeds.** This project only ever runs against
  pre-recorded video files played back at real-time pace
  (`services/detection/video_source.py`'s `speed_factor`/`target_fps`
  pacing) — a real deployment needs an actual RTSP/live-feed ingestion path,
  which has different failure modes (frame drops, reconnects, camera
  outages) than a file-backed `VideoSource` ever exercises.
- **Signal-preemption hardware.** The green-corridor simulation
  (`services/api/sim/corridor.py`) only ever flips a simulated `signal_state`
  broadcast over the dashboard's WebSocket — it never touches a real traffic
  signal controller. Real signal preemption is a hardware/municipal-
  infrastructure integration, describe the concept (what corridor sequencing
  would need to actually control), not attempt it.
- **FIR / insurance automation.** Auto-generating a First Information Report
  or insurance claim packet from an incident's evidence clip + severity +
  timestamp is a plausible extension but touches legal/liability questions
  well outside this project's scope — describe only.
- **Citizen-facing apps.** A public app for citizen-reported incidents or
  citizen ETA visibility is a different product surface from the
  operator-facing control room this project builds — describe only.
- **Statewide rollout.** Scaling from two demo camera configs to a real
  multi-camera, multi-city deployment raises questions (per-camera
  calibration at scale, see item 3 below, is exactly the kind of thing that
  gets harder, not easier, at rollout scale) — describe only.

## 2. Findings from the actual build that motivate their own future work

These weren't anticipated in the original plan — they surfaced while
calibrating real footage and running the eval harness, and are concrete
enough to describe as specific next steps rather than vague scaling
concerns.

- **Per-incident-type calibration profiles, not one config per camera.**
  E9-T1's eval run found that `junction_cam.yaml`'s collision-signal
  override (`stationary_duration_s` 3.0→45.0), which is what makes GATE-A's
  live demo clip reliable (stops it false-confirming on ordinary stopped
  city traffic), structurally prevents that same camera from detecting a
  collision-only incident shorter than 45s — real footage in the manifest
  demonstrates this directly (`ccd_crash_0001/4/5.mp4`, `cadp_0001.mp4`, all
  5-12.5s, all miss). A real deployment covering many incident types on one
  physical camera would need either (a) running multiple calibration
  profiles per camera and taking the union of their candidates, or (b) a
  less blunt anti-false-positive mechanism than a single global
  `stationary_duration_s` per camera. Worth a dedicated future-work
  paragraph — this is a real structural limitation of the current
  single-config-per-camera design, not a tuning oversight.
- **Denser or smarter junction seeding for the green corridor.** `E7-T5`
  found the nearest of 40 seeded OSM signal junctions to a real dispatch
  route was 285m away, well outside the 30m corridor-trigger radius — so
  the corridor effect is not guaranteed visible on an arbitrary real route.
  Future work: either seed junctions at real signal-controller density
  (requires a different data source than a generic OSM traffic-signal-node
  query) or make corridor triggering route-aware (trigger on any junction
  within some distance *of the route*, not of the ambulance's live
  position) rather than point-proximity to the ambulance.
- **Occlusion-robustness needs purpose-shot or better-curated footage.**
  The one occluded-style clip available during this build (`cadp_0024.mp4`)
  turned out to have a mid-clip digital zoom that collapses detection
  density right at the incident — a real ceiling on what any signal can do
  with that footage, not a threshold problem (documented in `PROGRESS.md`'s
  E8-T2/T3 entry). The eval harness's `occlusion_robustness` metric is
  correctly wired but currently has nothing positive to report because no
  manifest clip both is occluded *and* fires. This was flagged from the
  start as a placeholder-now/stage-later item (plan.md's original 2026-07-08
  decision) — future work is simply: film or source a fixed-camera (no
  zoom) occluded rider-down clip and add it to the manifest; no code change
  needed, this is purely a data gap.
- **Pose-confirmation boost is untested against the live demo path.**
  `PoseConfirmedRiderDownSignal`'s 0.85→0.95 boost is unit- and smoke-tested
  (synthetic fixtures + a real-model pose smoke test) but never fires during
  the actual two live GATE demos, since neither demo camera's real incident
  is a motorcycle-down scenario (GATE-A is crowd-carried bus/pedestrian,
  GATE-B is a stationary lorry). Future work: a third demo scenario, or a
  manifest addition, that actually exercises this specific code path
  end-to-end against real footage, not just synthetic fixtures.

---

*(Append new items here as they come up — don't let them leak into the
codebase per the standing scope-discipline rule, plan.md §1.4.)*
