"""Builds the media the dashboard's hosted replay demo serves.

Re-encodes the two demo camera videos and the evidence clip of every incident
in the recording into apps/dashboard/public/demo, smaller than the originals so
the hosted site loads quickly. Run it after scripts/record_demo.mjs, on the
machine that made the recording: the clips live in data/clips (gitignored).

    venv\\Scripts\\python.exe scripts\\build_demo_assets.py

The footage is CADP dataset video (see docs/data_checklist.md).
"""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEMO_DIR = ROOT / "apps/dashboard/public/demo"

# The camera feeds the control room shows (apps/dashboard/src/views/Control.tsx).
SCENARIO_VIDEOS = ["scenario1_junction.mp4", "scenario2_highway.mp4"]


def encode(src: Path, dst: Path, width: int, crf: int) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error", "-i", str(src),
            "-an", "-vf", f"scale={width}:-2", "-c:v", "libx264", "-preset", "slow",
            "-crf", str(crf), "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(dst),
        ],
        check=True,
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--recording", type=Path, default=DEMO_DIR / "recording.json")
    parser.add_argument("--clips", type=Path, default=ROOT / "data/clips")
    parser.add_argument("--processed", type=Path, default=ROOT / "data/processed")
    args = parser.parse_args()

    recording = json.loads(args.recording.read_text(encoding="utf-8"))
    incident_ids = [e["msg"]["payload"]["id"] for e in recording["events"] if e["msg"]["type"] == "incident.new"]

    for old in ("scenario_media", "media"):
        shutil.rmtree(DEMO_DIR / old, ignore_errors=True)

    for name in SCENARIO_VIDEOS:
        encode(args.processed / name, DEMO_DIR / "scenario_media" / name, width=960, crf=28)
        print(f"camera feed  {name}")

    missing = []
    for incident_id in incident_ids:
        src = args.clips / incident_id / "evidence.mp4"
        if not src.exists():
            missing.append(incident_id)
            continue
        encode(src, DEMO_DIR / "media" / incident_id / "evidence.mp4", width=854, crf=27)
        print(f"evidence     {incident_id}")

    total = sum(f.stat().st_size for f in DEMO_DIR.rglob("*") if f.is_file())
    print(f"{len(incident_ids) - len(missing)}/{len(incident_ids)} evidence clips, demo dir {total / 1e6:.1f} MB")
    if missing:
        raise SystemExit(f"no evidence clip in {args.clips} for: {', '.join(missing)}")


if __name__ == "__main__":
    main()
