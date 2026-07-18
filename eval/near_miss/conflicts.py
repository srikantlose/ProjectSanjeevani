"""Near-miss / conflict-counting mini-study over long-form footage (plan.md §12, E9-T3).

Runs the existing Detector + TrackHistoryBuilder (headless, high speed_factor) over
a video, grids the camera's road ROI into a `--grid` x `--grid` cell mesh, and logs
a "conflict" whenever two different tracks occupy the same cell within `--window-s`
seconds of each other with at least one of them still moving. This is a
Post-Encroachment-Time proxy, not a physically simulated collision check -- a count
of close space/time co-occurrences worth a human's attention, not a verified near-miss.
Public, non-Bengaluru footage per the project's 2026-07-08 data-sourcing decision
(see docs/data_checklist.md §5) -- the generated study.md says so explicitly.

Usage:
    venv\\Scripts\\python.exe -m eval.near_miss.conflicts \\
        --video data/processed/ua_detrac_0001.mp4 --camera configs/cameras/junction_cam.yaml
"""

from __future__ import annotations

import argparse
import csv
import math
from collections import defaultdict
from pathlib import Path

import cv2
import matplotlib

matplotlib.use("Agg")  # headless -- this script never runs with a display attached
import matplotlib.pyplot as plt
from shapely.geometry import Point, Polygon

from services.detection.config import CameraConfig, load_engine_config
from services.detection.detector import Detector
from services.detection.tracker_ctx import TrackHistoryBuilder
from services.detection.video_source import VideoSource

DEFAULT_GRID = 20
DEFAULT_WINDOW_S = 1.5
DEFAULT_DEDUPE_S = 5.0
DEFAULT_SPEED_FACTOR = 30.0

# Raw smoothed-velocity magnitude, not a literal px/s value -- same loosely-labeled
# convention every other signal module uses (e.g. crowd.py's SETTLED_SPEED_PX = 5.0,
# collision.py's STATIONARY_SPEED_THRESHOLD), so this stays consistent with them
# rather than "fixing" the unit naming in isolation.
CONFLICT_SPEED_THRESHOLD_PX = 5.0

RESULTS_DIR = Path("eval/near_miss/results")

PEDESTRIAN_CLASSES = {"person"}
TWO_WHEELER_CLASSES = {"motorcycle", "bicycle"}
VEHICLE_CLASSES = {"car", "bus", "truck"}


def _movement_type(cls: str) -> str:
    if cls in PEDESTRIAN_CLASSES:
        return "pedestrian"
    if cls in TWO_WHEELER_CLASSES:
        return "two_wheeler"
    return "vehicle"


def _pairing(cls_a: str, cls_b: str) -> str:
    a, b = sorted((_movement_type(cls_a), _movement_type(cls_b)))
    return f"{a}-{b}"


def _roi_polygon_and_bbox(camera: CameraConfig) -> tuple[Polygon, tuple[float, float, float, float]]:
    """Picks the camera's road-ish ROI to grid the study over. City cameras name it
    `road`, highway cameras name it `live_lane` (see configs/cameras/*.yaml) -- fall
    back to whichever ROI exists first if a camera uses some other name."""
    rois = camera.rois
    polygon_points = rois.get("road") or rois.get("live_lane")
    if polygon_points is None and rois:
        polygon_points = next(iter(rois.values()))
    if polygon_points is None:
        raise ValueError(f"camera {camera.camera_id} has no ROI to grid the near-miss study over")

    xs = [p[0] for p in polygon_points]
    ys = [p[1] for p in polygon_points]
    bbox = (min(xs), min(ys), max(xs), max(ys))
    return Polygon(polygon_points), bbox


def _grid_cell(centroid: tuple[float, float], bbox: tuple[float, float, float, float], grid: int) -> tuple[int, int]:
    x0, y0, x1, y1 = bbox
    w = max(x1 - x0, 1.0)
    h = max(y1 - y0, 1.0)
    cx = min(grid - 1, max(0, int((centroid[0] - x0) / w * grid)))
    cy = min(grid - 1, max(0, int((centroid[1] - y0) / h * grid)))
    return (cx, cy)


def collect_track_records(
    video_path: str,
    camera_yaml: str,
    grid: int = DEFAULT_GRID,
    speed_factor: float = DEFAULT_SPEED_FACTOR,
    max_frames: int | None = None,
) -> list[dict]:
    """Per in-ROI track per processed frame: {cell, ts, track_id, cls, speed, centroid}."""
    cfg = load_engine_config(camera_yaml)
    polygon, bbox = _roi_polygon_and_bbox(cfg.camera)

    device = None if cfg.detector.device == "auto" else cfg.detector.device
    detector = Detector(
        weights=cfg.detector.weights,
        imgsz=cfg.detector.imgsz,
        conf=cfg.detector.conf,
        iou=cfg.detector.iou,
        classes=tuple(cfg.detector.classes),
        device=device,
    )
    history = TrackHistoryBuilder()
    src = VideoSource(video_path, target_fps=cfg.processing.target_fps, speed_factor=speed_factor)

    records: list[dict] = []
    frame_count = 0
    for frame in src:
        ctx = history.update(
            frame_index=frame.index, timestamp_s=frame.timestamp_s, detections=detector.track(frame.image)
        )
        for track in ctx.tracks.values():
            if not polygon.contains(Point(track.centroid)):
                continue
            records.append(
                {
                    "cell": _grid_cell(track.centroid, bbox, grid),
                    "ts": ctx.timestamp_s,
                    "track_id": track.track_id,
                    "cls": track.cls,
                    "speed": math.hypot(*track.velocity),
                    "centroid": track.centroid,
                }
            )
        frame_count += 1
        if max_frames is not None and frame_count >= max_frames:
            break
    return records


def find_conflicts(
    track_records: list[dict],
    window_s: float = DEFAULT_WINDOW_S,
    dedupe_s: float = DEFAULT_DEDUPE_S,
    speed_threshold: float = CONFLICT_SPEED_THRESHOLD_PX,
) -> list[dict]:
    """`track_records` must be time-ordered (as `collect_track_records` produces).
    A conflict is logged when two *different* tracks occupy the same cell within
    `window_s` of each other and at least one has speed > `speed_threshold`. The
    same track pair is deduplicated within `dedupe_s` of its last logged conflict."""
    by_cell: dict[tuple[int, int], list[dict]] = defaultdict(list)
    last_conflict_ts: dict[tuple[int, int], float] = {}
    conflicts: list[dict] = []

    for rec in track_records:
        cell_history = by_cell[rec["cell"]]
        cell_history[:] = [r for r in cell_history if rec["ts"] - r["ts"] <= window_s]

        for prior in cell_history:
            if prior["track_id"] == rec["track_id"]:
                continue
            if max(prior["speed"], rec["speed"]) <= speed_threshold:
                continue

            pair_key = tuple(sorted((prior["track_id"], rec["track_id"])))
            last_ts = last_conflict_ts.get(pair_key)
            if last_ts is not None and rec["ts"] - last_ts < dedupe_s:
                continue
            last_conflict_ts[pair_key] = rec["ts"]

            conflicts.append(
                {
                    "ts": rec["ts"],
                    "cell": rec["cell"],
                    "track_a": prior["track_id"],
                    "track_b": rec["track_id"],
                    "cls_a": prior["cls"],
                    "cls_b": rec["cls"],
                    "pairing": _pairing(prior["cls"], rec["cls"]),
                    "centroid": (
                        (prior["centroid"][0] + rec["centroid"][0]) / 2,
                        (prior["centroid"][1] + rec["centroid"][1]) / 2,
                    ),
                }
            )

        cell_history.append(rec)

    return conflicts


def conflicts_per_hour_table(conflicts: list[dict]) -> dict[tuple[int, str], int]:
    table: dict[tuple[int, str], int] = defaultdict(int)
    for c in conflicts:
        table[(int(c["ts"] // 3600), c["pairing"])] += 1
    return dict(table)


def write_conflicts_csv(conflicts: list[dict], out_path: Path) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with open(out_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["ts", "track_a", "track_b", "cls_a", "cls_b", "pairing", "cell_x", "cell_y"])
        for c in conflicts:
            writer.writerow(
                [
                    f"{c['ts']:.2f}",
                    c["track_a"],
                    c["track_b"],
                    c["cls_a"],
                    c["cls_b"],
                    c["pairing"],
                    c["cell"][0],
                    c["cell"][1],
                ]
            )


def write_heatmap(conflicts: list[dict], video_path: str, out_path: Path) -> None:
    """Matplotlib hexbin of conflict centroids over a mid-video frame."""
    cap = cv2.VideoCapture(str(video_path))
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 1
    cap.set(cv2.CAP_PROP_POS_FRAMES, total_frames // 2)
    ok, frame = cap.read()
    cap.release()

    height, width = frame.shape[:2] if ok else (720, 1280)
    fig, ax = plt.subplots(figsize=(10, 10 * height / width))
    if ok:
        ax.imshow(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
    if conflicts:
        xs = [c["centroid"][0] for c in conflicts]
        ys = [c["centroid"][1] for c in conflicts]
        ax.hexbin(xs, ys, gridsize=20, cmap="Reds", alpha=0.6, mincnt=1)
    ax.set_title(f"Near-miss conflict density ({len(conflicts)} conflicts)")
    ax.axis("off")

    out_path.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(str(out_path), bbox_inches="tight")
    plt.close(fig)


STUDY_TEMPLATE = """# Near-miss mini-study: {video_stem}

**Honesty note:** this study runs against public, non-Bengaluru long-form
traffic footage (see `docs/data_checklist.md` §5 for the exact source), per
the project's 2026-07-08 data-sourcing decision. It demonstrates the
near-miss / conflict-counting *methodology* end-to-end against real dense
mixed traffic, not a claim about actual Bengaluru near-miss rates.

## Method

Post-Encroachment-Time proxy: a {grid}x{grid} grid over the camera's road
ROI; a conflict is logged whenever two different tracks occupy the same grid
cell within {window_s}s of each other, with at least one moving (speed >
{speed_threshold} px/frame -- this codebase's raw smoothed-velocity-magnitude
convention, not a literal px/s value; see `crowd.py`'s `SETTLED_SPEED_PX` for
the same convention). The same track pair is deduplicated within {dedupe_s}s
so one prolonged close encounter isn't counted many times over.

## Results

- Total conflicts: {total_conflicts}
- Conflicts by movement-type pairing: {pairing_counts}

### Conflicts per hour, by pairing

{hourly_table}

See `{csv_name}` for the full per-conflict record and `{heatmap_name}` for a
spatial density plot over a mid-video frame.
"""


def write_study_md(
    conflicts: list[dict],
    video_stem: str,
    grid: int,
    window_s: float,
    dedupe_s: float,
    speed_threshold: float,
    csv_name: str,
    heatmap_name: str,
    out_path: Path,
) -> None:
    hourly = conflicts_per_hour_table(conflicts)
    pairing_counts: dict[str, int] = defaultdict(int)
    for c in conflicts:
        pairing_counts[c["pairing"]] += 1

    if hourly:
        lines = ["| hour | pairing | count |", "|---|---|---|"]
        lines += [f"| {hour} | {pairing} | {count} |" for (hour, pairing), count in sorted(hourly.items())]
        hourly_table = "\n".join(lines)
    else:
        hourly_table = "_(no conflicts recorded)_"

    content = STUDY_TEMPLATE.format(
        video_stem=video_stem,
        grid=grid,
        window_s=window_s,
        speed_threshold=speed_threshold,
        dedupe_s=dedupe_s,
        total_conflicts=len(conflicts),
        pairing_counts=dict(pairing_counts),
        hourly_table=hourly_table,
        csv_name=csv_name,
        heatmap_name=heatmap_name,
    )
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with open(out_path, "w", encoding="utf-8") as f:
        f.write(content)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--video", required=True)
    parser.add_argument("--camera", required=True, help="path to a camera YAML (configs/cameras/*.yaml)")
    parser.add_argument("--grid", type=int, default=DEFAULT_GRID)
    parser.add_argument("--window-s", type=float, default=DEFAULT_WINDOW_S)
    parser.add_argument("--dedupe-s", type=float, default=DEFAULT_DEDUPE_S)
    parser.add_argument("--speed-factor", type=float, default=DEFAULT_SPEED_FACTOR)
    args = parser.parse_args()

    records = collect_track_records(args.video, args.camera, grid=args.grid, speed_factor=args.speed_factor)
    conflicts = find_conflicts(records, window_s=args.window_s, dedupe_s=args.dedupe_s)

    video_stem = Path(args.video).stem
    # heatmap.png/study.md are prefixed by video_stem, same as conflicts.csv -- the
    # plan.md §12 spec names them unprefixed, but the study is meant to be repeated
    # per downloaded sequence (docs/data_checklist.md §5), and unprefixed names would
    # silently overwrite one sequence's output with the next's.
    csv_path = RESULTS_DIR / f"{video_stem}_conflicts.csv"
    heatmap_path = RESULTS_DIR / f"{video_stem}_heatmap.png"
    study_path = RESULTS_DIR / f"{video_stem}_study.md"

    write_conflicts_csv(conflicts, csv_path)
    write_heatmap(conflicts, args.video, heatmap_path)
    write_study_md(
        conflicts,
        video_stem,
        args.grid,
        args.window_s,
        args.dedupe_s,
        CONFLICT_SPEED_THRESHOLD_PX,
        csv_path.name,
        heatmap_path.name,
        study_path,
    )

    print(f"{len(conflicts)} conflict(s) found over {len(records)} in-ROI track-frame record(s)")
    print(f"wrote {csv_path}")
    print(f"wrote {heatmap_path}")
    print(f"wrote {study_path}")


if __name__ == "__main__":
    main()
