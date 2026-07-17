"""Offline batch eval runner over the eval manifest (plan.md §11).

For each manifest row, runs the full detection engine (headless) against that
row's clip using its referenced camera config -- the camera YAML's own
`source_video` is overridden per-row, since the manifest reuses a handful of
shared camera configs (ROIs/thresholds/fusion weights) across many clips.

Usage:
    venv\\Scripts\\python.exe eval\\run_eval.py --manifest data/manifests/eval_manifest.csv [--speed-factor 30]
"""

from __future__ import annotations

import argparse
import csv
import json
from datetime import datetime, timezone
from pathlib import Path

from eval.metrics import build_summary
from services.api.db import Base, SessionLocal, engine
from services.api.models import EvalRun
from services.detection.engine import run as run_engine

DEFAULT_MANIFEST = "data/manifests/eval_manifest.csv"
DEFAULT_SPEED_FACTOR = 30.0
RESULTS_DIR = Path("eval/results")


def insert_eval_run(session_factory, run_at: str, manifest_path: str, summary: dict) -> None:
    db = session_factory()
    try:
        db.add(EvalRun(run_at=run_at, manifest_path=manifest_path, results_json=json.dumps(summary)))
        db.commit()
    finally:
        db.close()


def _read_manifest(manifest_path: Path) -> list[dict]:
    with open(manifest_path, newline="") as f:
        return list(csv.DictReader(f))


def evaluate_clip(row: dict, speed_factor: float, evidence_out_root: str) -> dict:
    gt_label = int(row["gt_label"])
    gt_event_time_s = float(row["gt_event_time_s"]) if row.get("gt_event_time_s") else None

    candidates = run_engine(
        row["camera_config"],
        headless=True,
        speed_factor=speed_factor,
        source_video_override=row["clip_path"],
        evidence_out_root=evidence_out_root,
        start_retry_thread=False,
    )
    candidates.sort(key=lambda c: c.detected_ts)
    first = candidates[0] if candidates else None

    latency_s = None
    if gt_label == 1 and first is not None and gt_event_time_s is not None:
        latency_s = first.detected_ts - gt_event_time_s

    signals = dict(first.signals) if first is not None else {}
    return {
        "clip": row["clip_path"],
        "scenario_type": row["scenario_type"],
        "gt_label": gt_label,
        "predicted": first is not None,
        "first_fire_ts": first.detected_ts if first is not None else None,
        "latency_s": latency_s,
        "signals": signals,
        "crowd_assisted": signals.get("crowd", 0) >= 0.5,
    }


def _print_markdown_table(records: list[dict]) -> None:
    header = ["clip", "scenario_type", "gt_label", "predicted", "first_fire_ts", "latency_s"]
    print("| " + " | ".join(header) + " |")
    print("|" + "|".join("---" for _ in header) + "|")
    for r in records:
        row = [
            r["clip"],
            r["scenario_type"],
            str(r["gt_label"]),
            str(r["predicted"]),
            f"{r['first_fire_ts']:.1f}" if r["first_fire_ts"] is not None else "-",
            f"{r['latency_s']:.1f}" if r["latency_s"] is not None else "-",
        ]
        print("| " + " | ".join(row) + " |")
    print()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--manifest", default=DEFAULT_MANIFEST)
    parser.add_argument("--speed-factor", type=float, default=DEFAULT_SPEED_FACTOR)
    parser.add_argument("--evidence-out-root", default="data/clips")
    parser.add_argument("--output-dir", default=str(RESULTS_DIR))
    args = parser.parse_args()

    rows = _read_manifest(Path(args.manifest))
    records = [evaluate_clip(row, args.speed_factor, args.evidence_out_root) for row in rows]

    summary = build_summary(records)

    _print_markdown_table(records)
    print("## Summary\n")
    print(f"- tpr: {summary['tpr']}")
    print(f"- far: {summary['far']}")
    print(f"- mean_latency_by_scenario_type: {summary['mean_latency_by_scenario_type']}")
    print(f"- crowd_vs_direct: {summary['crowd_vs_direct']}")
    print(f"- occlusion_robustness: {summary['occlusion_robustness']}")
    print(f"- crash_to_dispatch_s: {summary['crash_to_dispatch_s']}")

    run_id = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    out_dir = Path(args.output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    out_path = out_dir / f"{run_id}.json"
    with open(out_path, "w") as f:
        json.dump({"run_id": run_id, "records": records, "summary": summary}, f, indent=2)
    print(f"\nwrote {out_path}")

    Base.metadata.create_all(bind=engine)
    insert_eval_run(SessionLocal, run_at=run_id, manifest_path=args.manifest, summary=summary)
    print(f"inserted eval_runs row (run_at={run_id}) -- GET /api/metrics/summary now serves it")


if __name__ == "__main__":
    main()
