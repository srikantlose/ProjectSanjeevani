# Sanjeevani dashboard

The operator-facing side of Sanjeevani: React 18, TypeScript, Vite, Tailwind v4, MapLibre GL and Zustand.

| Route | Who it's for |
|---|---|
| `/control` | Control-room operator: camera feeds, incident list, evidence clip, why it was flagged, confirm or reject |
| `/dispatch` | Dispatcher: golden-hour clock, ambulance trip, green-corridor junctions, live map |
| `/hospital` | Trauma team: pre-alerts with likely injury and a countdown to arrival |
| `/metrics` | Anyone: results from the latest evaluation run |

## Commands

```powershell
npm install
npx vite                 # against the API on http://localhost:8000
npm run build            # type-check + production build
npm run lint             # oxlint
npm run dev:demo         # replay mode, no API needed (see below)
npm run build:demo       # what Vercel deploys
```

Point it at an API on another port with `VITE_API_BASE`, for example `VITE_API_BASE=http://127.0.0.1:8010 npx vite`.

## Where things live

- `src/index.css`: design tokens (colours, radii, shadows, fonts) for the dark night shift (the default) and the light day shift.
- `src/lib/display.tsx`: shared primitives (`Card`, `Pill`, `StatCard`) and the plain-language names for severities, statuses and signals.
- `src/lib/clock.ts`: the dashboard's "now", which the replay can speed up.
- `src/types/events.ts`: mirror of the API's payloads (`services/api/schemas.py`); change both together.

## Replay mode

`--mode demo` (set by `.env.demo`) builds a dashboard with no API behind it. `src/lib/demo.ts` plays `public/demo/recording.json`, a real run recorded by `scripts/record_demo.mjs`, into the same store the WebSocket normally feeds. Alerts play at their recorded times. A dispatch starts only when the visitor confirms its incident, with every timestamp shifted to that moment. The camera feeds and evidence clips under `public/demo/` come from `scripts/build_demo_assets.py` and are gitignored.
