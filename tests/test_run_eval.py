import json
from types import SimpleNamespace

from sqlalchemy.orm import sessionmaker

from eval.run_eval import evaluate_clip, insert_eval_run


def _candidate(detected_ts, signals):
    return SimpleNamespace(detected_ts=detected_ts, signals=signals)


def _row(clip_path="clip.mp4", scenario_type="city_collision", gt_label="1", gt_event_time_s="3.0", camera_config="cam.yaml"):
    return {
        "clip_path": clip_path,
        "scenario_type": scenario_type,
        "gt_label": gt_label,
        "gt_event_time_s": gt_event_time_s,
        "camera_config": camera_config,
    }


def test_evaluate_clip_picks_earliest_candidate_and_computes_latency(monkeypatch):
    out_of_order = [_candidate(20.0, {"collision": 0.95}), _candidate(5.0, {"collision": 0.6})]
    monkeypatch.setattr("eval.run_eval.run_engine", lambda *a, **k: out_of_order)

    record = evaluate_clip(_row(gt_event_time_s="3.0"), speed_factor=30.0, evidence_out_root="unused")

    assert record["predicted"] is True
    assert record["first_fire_ts"] == 5.0
    assert record["latency_s"] == 2.0  # 5.0 - 3.0
    assert record["signals"] == {"collision": 0.6}


def test_evaluate_clip_no_candidates_is_a_clean_miss(monkeypatch):
    monkeypatch.setattr("eval.run_eval.run_engine", lambda *a, **k: [])

    record = evaluate_clip(_row(), speed_factor=30.0, evidence_out_root="unused")

    assert record["predicted"] is False
    assert record["first_fire_ts"] is None
    assert record["latency_s"] is None
    assert record["signals"] == {}
    assert record["crowd_assisted"] is False


def test_evaluate_clip_negative_row_has_no_latency_even_if_it_fires(monkeypatch):
    monkeypatch.setattr("eval.run_eval.run_engine", lambda *a, **k: [_candidate(10.0, {"collision": 0.9})])

    record = evaluate_clip(_row(gt_label="0", scenario_type="city_negative", gt_event_time_s=""), speed_factor=30.0, evidence_out_root="unused")

    assert record["predicted"] is True  # false alarm, correctly recorded as a firing
    assert record["latency_s"] is None  # latency is only meaningful for real incidents


def test_evaluate_clip_crowd_assisted_flag_from_first_candidate_signals(monkeypatch):
    monkeypatch.setattr("eval.run_eval.run_engine", lambda *a, **k: [_candidate(1.0, {"crowd": 0.8, "collision": 0.6})])

    record = evaluate_clip(_row(), speed_factor=30.0, evidence_out_root="unused")

    assert record["crowd_assisted"] is True


def test_insert_eval_run_writes_a_readable_row(tmp_path):
    from services.api.db import Base, make_engine
    from services.api.models import EvalRun

    engine = make_engine(str(tmp_path / "test.db"))
    Base.metadata.create_all(bind=engine)
    session_factory = sessionmaker(autocommit=False, autoflush=False, bind=engine)

    insert_eval_run(session_factory, run_at="20260718T000000Z", manifest_path="data/manifests/eval_manifest.csv", summary={"tpr": 0.5})

    db = session_factory()
    try:
        row = db.query(EvalRun).order_by(EvalRun.run_at.desc()).first()
    finally:
        db.close()

    assert row is not None
    assert row.manifest_path == "data/manifests/eval_manifest.csv"
    assert json.loads(row.results_json) == {"tpr": 0.5}
