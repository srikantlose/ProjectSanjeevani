from pathlib import Path

import cv2
import numpy as np

from eval.near_miss.conflicts import (
    _grid_cell,
    _movement_type,
    _pairing,
    _roi_polygon_and_bbox,
    collect_track_records,
    conflicts_per_hour_table,
    find_conflicts,
    write_conflicts_csv,
    write_heatmap,
    write_study_md,
)
from services.detection.config import load_engine_config

VTEST_CAMERA_YAML = str(Path(__file__).resolve().parent.parent / "configs" / "cameras" / "vtest_highway_test.yaml")


def _rec(track_id, ts, cell=(0, 0), cls="car", speed=0.0, centroid=(0.0, 0.0)):
    return {"cell": cell, "ts": ts, "track_id": track_id, "cls": cls, "speed": speed, "centroid": centroid}


def test_movement_type_groups_classes_as_specced():
    assert _movement_type("person") == "pedestrian"
    assert _movement_type("motorcycle") == "two_wheeler"
    assert _movement_type("bicycle") == "two_wheeler"
    assert _movement_type("car") == "vehicle"
    assert _movement_type("bus") == "vehicle"
    assert _movement_type("truck") == "vehicle"


def test_pairing_matches_the_three_named_in_plan_md():
    assert _pairing("person", "car") == "pedestrian-vehicle"
    assert _pairing("car", "person") == "pedestrian-vehicle"  # order-independent
    assert _pairing("motorcycle", "truck") == "two_wheeler-vehicle"
    assert _pairing("car", "bus") == "vehicle-vehicle"


def test_grid_cell_clamps_at_the_bbox_boundary():
    bbox = (0.0, 0.0, 100.0, 100.0)
    assert _grid_cell((0.0, 0.0), bbox, grid=20) == (0, 0)
    # exactly at the max edge must clamp to the last cell, not overflow to `grid`
    assert _grid_cell((100.0, 100.0), bbox, grid=20) == (19, 19)
    assert _grid_cell((50.0, 50.0), bbox, grid=20) == (10, 10)


def test_roi_polygon_and_bbox_falls_back_across_camera_types():
    cfg = load_engine_config(VTEST_CAMERA_YAML)
    polygon, bbox = _roi_polygon_and_bbox(cfg.camera)
    assert bbox == (0.0, 0.0, 768.0, 576.0)
    assert polygon.contains(polygon.centroid)


def test_two_tracks_share_a_cell_within_window_and_one_is_fast():
    records = [
        _rec(1, ts=0.0, speed=8.0),
        _rec(2, ts=1.0, speed=0.0),  # within window_s=1.5, different track, one fast
    ]
    conflicts = find_conflicts(records, window_s=1.5, dedupe_s=5.0)
    assert len(conflicts) == 1
    assert {conflicts[0]["track_a"], conflicts[0]["track_b"]} == {1, 2}


def test_no_conflict_when_both_tracks_are_slow():
    records = [_rec(1, ts=0.0, speed=1.0), _rec(2, ts=1.0, speed=2.0)]
    assert find_conflicts(records, window_s=1.5, dedupe_s=5.0) == []


def test_no_conflict_outside_the_time_window():
    records = [_rec(1, ts=0.0, speed=8.0), _rec(2, ts=5.0, speed=8.0)]
    assert find_conflicts(records, window_s=1.5, dedupe_s=5.0) == []


def test_no_self_conflict_for_the_same_track_id():
    records = [_rec(1, ts=0.0, speed=8.0), _rec(1, ts=0.5, speed=8.0)]
    assert find_conflicts(records, window_s=1.5, dedupe_s=5.0) == []


def test_same_pair_deduped_within_dedupe_window_but_not_after():
    records = [
        _rec(1, ts=0.0, speed=8.0),
        _rec(2, ts=0.5, speed=8.0),    # first conflict for (1,2)
        _rec(1, ts=1.0, speed=8.0),    # still within dedupe_s=5.0 of the first -- suppressed
        _rec(1, ts=10.0, speed=8.0),   # keeps track 1 present in the cell near ts=10
        _rec(2, ts=10.5, speed=8.0),   # long after dedupe_s has elapsed -- counts again
    ]
    conflicts = find_conflicts(records, window_s=1.5, dedupe_s=5.0)
    assert len(conflicts) == 2
    assert conflicts[0]["ts"] == 0.5
    assert conflicts[1]["ts"] == 10.5


def test_conflicts_per_hour_table_buckets_by_hour_and_pairing():
    conflicts = [
        {"ts": 10.0, "pairing": "pedestrian-vehicle"},
        {"ts": 20.0, "pairing": "pedestrian-vehicle"},
        {"ts": 3700.0, "pairing": "vehicle-vehicle"},
    ]
    table = conflicts_per_hour_table(conflicts)
    assert table[(0, "pedestrian-vehicle")] == 2
    assert table[(1, "vehicle-vehicle")] == 1


def test_write_conflicts_csv_round_trips(tmp_path):
    conflicts = [
        {
            "ts": 1.23,
            "track_a": 1,
            "track_b": 2,
            "cls_a": "person",
            "cls_b": "car",
            "pairing": "pedestrian-vehicle",
            "cell": (3, 4),
            "centroid": (10.0, 20.0),
        }
    ]
    out_path = tmp_path / "clip_conflicts.csv"
    write_conflicts_csv(conflicts, out_path)

    lines = out_path.read_text().strip().splitlines()
    assert lines[0] == "ts,track_a,track_b,cls_a,cls_b,pairing,cell_x,cell_y"
    assert lines[1] == "1.23,1,2,person,car,pedestrian-vehicle,3,4"


def test_write_study_md_includes_honesty_note_and_real_counts(tmp_path):
    conflicts = [
        {"ts": 5.0, "pairing": "pedestrian-vehicle", "centroid": (1.0, 1.0)},
        {"ts": 3605.0, "pairing": "vehicle-vehicle", "centroid": (2.0, 2.0)},
    ]
    out_path = tmp_path / "clip_study.md"
    write_study_md(
        conflicts,
        video_stem="clip",
        grid=20,
        window_s=1.5,
        dedupe_s=5.0,
        speed_threshold=5.0,
        csv_name="clip_conflicts.csv",
        heatmap_name="clip_heatmap.png",
        out_path=out_path,
    )

    # explicit utf-8 (not the platform-default locale encoding) -- the honesty note
    # references "docs/data_checklist.md §5", and on Windows the default locale
    # encoding (cp1252) writes a byte sequence that isn't valid utf-8, which would
    # break for any reader (or CI) that assumes utf-8.
    text = out_path.read_text(encoding="utf-8")
    assert "public, non-Bengaluru" in text
    assert "Total conflicts: 2" in text
    assert "clip_conflicts.csv" in text
    assert "clip_heatmap.png" in text
    assert "| 0 | pedestrian-vehicle | 1 |" in text
    assert "| 1 | vehicle-vehicle | 1 |" in text


def _write_synthetic_video(path: Path, n_frames: int = 5) -> None:
    writer = cv2.VideoWriter(str(path), cv2.VideoWriter_fourcc(*"mp4v"), 10, (64, 48))
    for _ in range(n_frames):
        writer.write(np.zeros((48, 64, 3), dtype=np.uint8))
    writer.release()


def test_write_heatmap_produces_a_nonempty_png_with_and_without_conflicts(tmp_path):
    video_path = tmp_path / "synthetic.mp4"
    _write_synthetic_video(video_path)

    empty_out = tmp_path / "empty_heatmap.png"
    write_heatmap([], str(video_path), empty_out)
    assert empty_out.exists()
    assert empty_out.stat().st_size > 0

    populated_out = tmp_path / "populated_heatmap.png"
    write_heatmap([{"centroid": (10.0, 10.0)}, {"centroid": (30.0, 20.0)}], str(video_path), populated_out)
    assert populated_out.exists()
    assert populated_out.stat().st_size > 0


def test_collect_track_records_only_keeps_in_roi_tracks_from_real_footage(vtest_video):
    records = collect_track_records(
        str(vtest_video), VTEST_CAMERA_YAML, grid=20, speed_factor=30.0, max_frames=10
    )
    # vtest's live_lane ROI covers the whole frame boundary (see configs/cameras/
    # vtest_highway_test.yaml), so every detected track should qualify -- this is
    # really an integration smoke test that the Detector/TrackHistoryBuilder/ROI
    # wiring works together end-to-end against real footage, not a specific-count assertion.
    assert isinstance(records, list)
    for r in records:
        assert set(r) == {"cell", "ts", "track_id", "cls", "speed", "centroid"}
        cx, cy = r["cell"]
        assert 0 <= cx < 20
        assert 0 <= cy < 20
