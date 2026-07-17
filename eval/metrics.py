"""Pure metric functions over per-clip eval records (plan.md §11).

Each record is a dict shaped like:
    {clip, scenario_type, gt_label, predicted, first_fire_ts, latency_s, signals, crowd_assisted}
`latency_s`/`signals` are None/{} when no candidate fired.
"""

from __future__ import annotations

OCCLUDED_SUFFIX = "_occluded"


def compute_tpr(records: list[dict]) -> float | None:
    """True positive rate: fraction of real-incident clips (gt_label=1) that fired a candidate."""
    positives = [r for r in records if r["gt_label"] == 1]
    if not positives:
        return None
    return sum(1 for r in positives if r["predicted"]) / len(positives)


def compute_far(records: list[dict]) -> float | None:
    """False alarm rate: fraction of clean clips (gt_label=0) that incorrectly fired a candidate."""
    negatives = [r for r in records if r["gt_label"] == 0]
    if not negatives:
        return None
    return sum(1 for r in negatives if r["predicted"]) / len(negatives)


def compute_mean_latency_by_scenario_type(records: list[dict]) -> dict[str, float]:
    by_type: dict[str, list[float]] = {}
    for r in records:
        if r["gt_label"] == 1 and r.get("latency_s") is not None:
            by_type.setdefault(r["scenario_type"], []).append(r["latency_s"])
    return {t: sum(v) / len(v) for t, v in by_type.items()}


def _group_stats(group: list[dict]) -> dict:
    n = len(group)
    detected = [r for r in group if r["predicted"]]
    latencies = [r["latency_s"] for r in detected if r.get("latency_s") is not None]
    return {
        "n": n,
        "tpr": (len(detected) / n) if n else None,
        "mean_latency_s": (sum(latencies) / len(latencies)) if latencies else None,
    }


def compute_crowd_assisted_split(records: list[dict]) -> dict[str, dict]:
    """Detection performance (positives only), split by whether the first candidate's
    crowd signal carried the detection (`crowd_assisted`) vs. a direct signal alone."""
    positives = [r for r in records if r["gt_label"] == 1]
    crowd_assisted = [r for r in positives if r.get("crowd_assisted")]
    direct_only = [r for r in positives if not r.get("crowd_assisted")]
    return {"crowd_assisted": _group_stats(crowd_assisted), "direct_only": _group_stats(direct_only)}


def compute_occlusion_robustness(records: list[dict]) -> int:
    """Count of *_occluded rows where the crowd signal alone carried the detection
    (crowd >= 0.5) while collision stayed below its own override threshold (< 0.9) --
    i.e. cases the crowd signal caught that a direct collision reading would have missed."""
    count = 0
    for r in records:
        if not r["scenario_type"].endswith(OCCLUDED_SUFFIX):
            continue
        signals = r.get("signals") or {}
        if signals.get("crowd", 0) >= 0.5 and signals.get("collision", 0) < 0.9:
            count += 1
    return count


def build_summary(records: list[dict]) -> dict:
    return {
        "tpr": compute_tpr(records),
        "far": compute_far(records),
        "mean_latency_by_scenario_type": compute_mean_latency_by_scenario_type(records),
        "crowd_vs_direct": compute_crowd_assisted_split(records),
        "occlusion_robustness": compute_occlusion_robustness(records),
        "crash_to_dispatch_s": None,  # filled manually after a timed live-loop rehearsal (simulated, human-in-loop)
    }
