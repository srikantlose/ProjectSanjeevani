# Sanjeevani · ಸಂಜೀವನಿ

AI accident detection and golden-hour response for Indian roads, piloted on Bengaluru traffic footage.

Sanjeevani watches traffic camera video and flags a probable crash within seconds, including when the impact itself is hidden and the only sign is people running onto the road. An operator confirms it with one tap. The system then triages severity, dispatches the nearest ambulance on the real Bengaluru road network, holds the traffic signals on its route green, and pre-alerts the hospital with the likely injury and arrival time.

**[Try the live demo →](https://project-sanjeevani-sepia.vercel.app)**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/control-dark.jpg">
  <img alt="Control room reviewing a high-severity incident at Trinity Circle: evidence clip, reasons it was flagged and a one-tap decision" src="docs/images/control-light.jpg">
</picture>

## The live demo

The hosted demo replays a recorded run of the real system: both demo cameras played through the detection engine and API, every alert, ambulance position, signal change and hospital pre-alert exactly as the server sent them. Alerts arrive on their own; you decide. Confirm one and its ambulance sets off from that moment.

- It plays in real time (1×), as the run happened. A real ambulance takes about eight minutes to reach the scene, so switch to 4× or 10× if you don't want to wait.
- The detection engine, API and ambulance simulation are not running behind it. Vercel hosts the dashboard only; see [How the demo is built](#how-the-demo-is-built).
- Map tiles come from OpenStreetMap.

<p align="center"><img alt="Replay walkthrough: an alert arrives, the operator confirms it, the ambulance drives its route and the hospital gets its pre-alert" src="docs/images/demo.gif" width="900"></p>

## What it does

**Detect → Verify → Triage → Dispatch → Resolve**

1. **Detect.** A Python engine watches a camera feed (a video file played at real-time pace) with YOLO11 and ByteTrack, and fuses five signals into one score:

   | Signal | What it looks for |
   |---|---|
   | Crowd gathering | People converging on the carriageway and staying there. Fires even when the impact is occluded. |
   | Vehicle impact | Tracks overlapping with a sudden velocity drop, then staying stopped |
   | Rider down | A person lying beside a stopped two-wheeler |
   | Traffic stalls | Throughput on an approach collapsing below its normal level |
   | Stopped in lane | A vehicle at rest in a live lane (highway mode) |

2. **Verify.** The control room shows a short evidence clip and the reasons in plain language. The operator taps *Yes, send an ambulance* or *No, false alarm*.
3. **Triage.** A deterministic rule table rates severity LOW, MEDIUM or HIGH and says which rule fired, for example "pedestrian hit" or "stalled vehicle in live lane".
4. **Dispatch.** The nearest free ambulance is routed with OSRM over the real road network and drives the route in simulation.
5. **Resolve.** Junctions on the route are held green just ahead of the ambulance. When it reaches the scene, the destination hospital gets a pre-alert with the likely injury and a live countdown.

Each step is real code. The ambulances, signals and hospitals are simulated actors on real map data.

## Screens

| Control room | Dispatch |
|---|---|
| <img alt="Control room" src="docs/images/control-dark.jpg"> | <img alt="Dispatch board with an ambulance en route" src="docs/images/dispatch-dark.jpg"> |
| **Hospital** | **Performance** |
| <img alt="Hospital pre-alert board" src="docs/images/hospital-dark.jpg"> | <img alt="Evaluation results" src="docs/images/metrics-dark.jpg"> |

The dashboard opens in night shift (dark). The sun button in the top bar switches to day shift (light), and the choice is remembered.

## How it works

```mermaid
flowchart LR
    subgraph Engine["Detection engine · services/detection"]
        V[Camera video] --> D[YOLO11 + ByteTrack]
        D --> S[5 signals]
        S --> F[Fusion + severity]
        F --> E[Evidence clip]
    end
    subgraph API["API · services/api (FastAPI + SQLite)"]
        I[(Incidents)]
        SIM[Simulators<br/>ambulance · corridor · hospital]
        WS[WebSocket hub]
    end
    E -- "POST candidate" --> I
    I --> WS
    SIM --> WS
    WS --> UI["Dashboard · apps/dashboard<br/>control · dispatch · hospital · performance"]
    UI -- "confirm / reject" --> I
    I -- "on confirm" --> SIM
    SIM -. routes .-> OSRM[OSRM]
```

- **Engine** (`services/detection`): per-camera YAML config, five signal modules, weighted fusion with override rules, severity table, a ring buffer that writes the evidence clip, and an emitter with an on-disk retry queue.
- **API** (`services/api`): FastAPI with SQLite, a WebSocket hub, and the simulators as asyncio tasks. It also proxies and caches OSM map tiles so a rehearsed demo runs offline.
- **Dashboard** (`apps/dashboard`): React, TypeScript, Vite, Tailwind v4, MapLibre GL and Zustand.

The full design, including payload contracts and the build order, is in [`plan.md`](plan.md).

## Results

From the evaluation set (22 labelled clips: 7 incidents, 15 clean) and timings on an RTX 4060:

| Measure | Result |
|---|---|
| Real incidents caught | 29% (2 of 7) |
| False alarms | 0% (0 of 15) |
| Time to first alert | 26.8 s city junction (crowd signal) · 19.8 s highway (stalled vehicle) |
| Detector throughput | 72.8 FPS (YOLO11s at 960 px + ByteTrack) |
| Confirm to ambulance dispatched | ~0.9 s |

The detection rate is low for a reason we kept rather than tuned away. The junction camera's config is calibrated for the crowd-carried demo scenario, so a collision on its own must stay still for 45 s before it counts. The collision-only clips are 5–12 s long. A real deployment would need per-incident-type profiles. The reasoning is in [`PROGRESS.md`](PROGRESS.md) (E9-T1), and [`docs/future_work.md`](docs/future_work.md) covers what's next.

## Running it locally

You need Python 3.13, Node 24, ffmpeg on `PATH`, and an NVIDIA GPU for real-time detection.

```powershell
# Python side
python -m venv venv
venv\Scripts\pip install torch torchvision --index-url https://download.pytorch.org/whl/cu128
venv\Scripts\pip install -r requirements.txt
venv\Scripts\python.exe scripts\download_models.py

# Dashboard
cd apps\dashboard
npm install
```

The footage isn't in the repo. [`docs/data_checklist.md`](docs/data_checklist.md) lists the sources, how to fetch them, and the `scripts/make_clips.py` step that prepares them.

Then, in three terminals:

```powershell
venv\Scripts\python.exe -m uvicorn services.api.main:app --port 8000      # API
cd apps\dashboard; npx vite                                                # dashboard on :5173
venv\Scripts\python.exe -m services.detection.engine --camera configs\cameras\junction_cam.yaml
```

Swap in `highway_cam.yaml` for the highway scenario. If port 8000 is taken, run the API on another port and start the dashboard with `VITE_API_BASE=http://127.0.0.1:8010`. `scripts\preflight.py` checks the machine before a demo, and `venv\Scripts\python.exe -m pytest -q` runs the tests.

## How the demo is built

The hosted site is the same dashboard built in replay mode (`npm run build:demo`, see [`apps/dashboard/src/lib/demo.ts`](apps/dashboard/src/lib/demo.ts)). To record a new run and redeploy:

```powershell
# API on a fresh database, then:
node scripts\record_demo.mjs                        # ~20 min, writes apps/dashboard/public/demo/recording.json
venv\Scripts\python.exe scripts\build_demo_assets.py # re-encodes the camera feeds and evidence clips
cd apps\dashboard; vercel build --prod; vercel deploy --prebuilt --prod
```

## Data and credits

- Demo and evaluation footage: the **CADP** CCTV traffic-accident dataset (Shah et al., [arXiv:1809.05782](https://arxiv.org/abs/1809.05782), [project page](https://ankitshah009.github.io/accident_forecasting_traffic_camera)), plus the **Car Crash Dataset** (Bao et al., ACM MM 2020, [GitHub](https://github.com/Cogito2012/CarCrashDataset)) for clean clips. Both are research datasets; the footage belongs to its owners.
- Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors; routing by [OSRM](https://project-osrm.org).
- Detection by [Ultralytics YOLO11](https://docs.ultralytics.com).
