from eval.metrics import (
    build_summary,
    compute_crowd_assisted_split,
    compute_far,
    compute_mean_latency_by_scenario_type,
    compute_occlusion_robustness,
    compute_tpr,
)


def _record(
    clip="clip.mp4",
    scenario_type="city_collision",
    gt_label=1,
    predicted=True,
    first_fire_ts=None,
    latency_s=None,
    signals=None,
    crowd_assisted=False,
):
    return {
        "clip": clip,
        "scenario_type": scenario_type,
        "gt_label": gt_label,
        "predicted": predicted,
        "first_fire_ts": first_fire_ts,
        "latency_s": latency_s,
        "signals": signals or {},
        "crowd_assisted": crowd_assisted,
    }


def test_tpr_counts_detected_positives_only():
    records = [
        _record(gt_label=1, predicted=True),
        _record(gt_label=1, predicted=True),
        _record(gt_label=1, predicted=False),
        _record(gt_label=0, predicted=False),
    ]
    assert compute_tpr(records) == 2 / 3


def test_tpr_none_when_no_positives():
    records = [_record(gt_label=0, predicted=False)]
    assert compute_tpr(records) is None


def test_far_counts_false_positives_on_negatives_only():
    records = [
        _record(gt_label=0, predicted=True),
        _record(gt_label=0, predicted=False),
        _record(gt_label=0, predicted=False),
        _record(gt_label=1, predicted=True),
    ]
    assert compute_far(records) == 1 / 3


def test_far_none_when_no_negatives():
    records = [_record(gt_label=1, predicted=True)]
    assert compute_far(records) is None


def test_mean_latency_grouped_by_scenario_type_positives_only():
    records = [
        _record(scenario_type="city_collision", gt_label=1, latency_s=1.0),
        _record(scenario_type="city_collision", gt_label=1, latency_s=3.0),
        _record(scenario_type="city_crowd_only", gt_label=1, latency_s=10.0),
        _record(scenario_type="city_collision", gt_label=0, latency_s=99.0),  # excluded: negative
        _record(scenario_type="city_collision", gt_label=1, predicted=False, latency_s=None),  # excluded: no fire
    ]
    result = compute_mean_latency_by_scenario_type(records)
    assert result == {"city_collision": 2.0, "city_crowd_only": 10.0}


def test_crowd_assisted_split_separates_positives_by_crowd_flag():
    records = [
        _record(gt_label=1, predicted=True, latency_s=5.0, crowd_assisted=True),
        _record(gt_label=1, predicted=True, latency_s=15.0, crowd_assisted=True),
        _record(gt_label=1, predicted=False, crowd_assisted=True),
        _record(gt_label=1, predicted=True, latency_s=2.0, crowd_assisted=False),
        _record(gt_label=0, predicted=True, crowd_assisted=True),  # excluded: negative
    ]
    split = compute_crowd_assisted_split(records)
    assert split["crowd_assisted"] == {"n": 3, "tpr": 2 / 3, "mean_latency_s": 10.0}
    assert split["direct_only"] == {"n": 1, "tpr": 1.0, "mean_latency_s": 2.0}


def test_occlusion_robustness_counts_crowd_carried_occluded_rows():
    records = [
        _record(scenario_type="city_riderdown_occluded", signals={"crowd": 0.8, "collision": 0.6}),
        _record(scenario_type="city_riderdown_occluded", signals={"crowd": 0.3, "collision": 0.95}),
        _record(scenario_type="city_riderdown_occluded", signals={"crowd": 0.9, "collision": 0.95}),  # excluded
        _record(scenario_type="city_collision", signals={"crowd": 0.8, "collision": 0.6}),  # excluded: not occluded
        _record(scenario_type="city_riderdown_occluded", predicted=False, signals={}),  # no candidate at all
    ]
    assert compute_occlusion_robustness(records) == 1


def test_build_summary_shape():
    records = [
        _record(gt_label=1, predicted=True, latency_s=4.0, signals={"collision": 0.95}),
        _record(gt_label=0, predicted=False),
    ]
    summary = build_summary(records)
    assert summary["tpr"] == 1.0
    assert summary["far"] == 0.0
    assert summary["mean_latency_by_scenario_type"] == {"city_collision": 4.0}
    assert "crowd_vs_direct" in summary
    assert summary["occlusion_robustness"] == 0
    assert summary["crash_to_dispatch_s"] is None
