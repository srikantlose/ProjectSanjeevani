"""Pre-flight checks before a live demo run (plan.md §13/§14, E10-T1).

Checks: CUDA available, demo ports (8000 API / 5173 dashboard) free, ffmpeg
present, every demo-pair route cached under data/routes/, tile cache
non-empty, and both scenario videos exist on disk.

Usage:
    venv\\Scripts\\python.exe scripts\\preflight.py
"""

from __future__ import annotations

import shutil
import socket
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from services.api.sim.routing import ROUTES_DIR, SCENARIO_LOCATIONS, _load_seed_points  # noqa: E402
from services.detection.config import load_engine_config  # noqa: E402

DEMO_PORTS = (8000, 5173)
CAMERA_CONFIGS = ("configs/cameras/junction_cam.yaml", "configs/cameras/highway_cam.yaml")


def _port_free(port: int, host: str = "127.0.0.1") -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.5)
        return s.connect_ex((host, port)) != 0


def check_cuda() -> tuple[bool, str]:
    import torch

    available = torch.cuda.is_available()
    return available, ("CUDA available" if available else "CUDA not available -- detection will run on CPU, likely too slow for a live demo")


def check_ports() -> tuple[bool, str]:
    busy = [p for p in DEMO_PORTS if not _port_free(p)]
    if busy:
        return False, f"port(s) already in use: {busy} -- stop whatever's listening before the demo"
    return True, f"ports {DEMO_PORTS} free"


def check_ffmpeg() -> tuple[bool, str]:
    path = shutil.which("ffmpeg")
    return (path is not None), (path or "ffmpeg not found on PATH")


def check_routes() -> tuple[bool, str]:
    ambulances = _load_seed_points("ambulances.json", "id", "home_lat", "home_lon")
    hospitals = _load_seed_points("hospitals.json", "id", "lat", "lon")

    expected = set()
    for amb_id in ambulances:
        for scene_id in SCENARIO_LOCATIONS:
            expected.add(f"{amb_id}__{scene_id}.geojson")
    for scene_id in SCENARIO_LOCATIONS:
        for hosp_id in hospitals:
            expected.add(f"{scene_id}__{hosp_id}.geojson")

    missing = sorted(name for name in expected if not (ROUTES_DIR / name).exists())
    if missing:
        shown = missing[:5]
        suffix = "..." if len(missing) > 5 else ""
        return False, f"{len(missing)}/{len(expected)} demo-pair route(s) missing: {shown}{suffix}"
    return True, f"all {len(expected)} demo-pair routes cached"


def check_tile_cache() -> tuple[bool, str]:
    cache_dir = Path("data/tile_cache")
    has_tiles = cache_dir.exists() and any(cache_dir.rglob("*.png"))
    return has_tiles, ("tile cache has cached tiles" if has_tiles else "tile cache empty -- tiles will be fetched live during the demo")


def check_scenario_videos() -> tuple[bool, str]:
    missing = []
    for camera_yaml in CAMERA_CONFIGS:
        cfg = load_engine_config(camera_yaml)
        if not Path(cfg.camera.source_video).exists():
            missing.append(f"{camera_yaml} -> {cfg.camera.source_video}")
    if missing:
        return False, f"missing source video(s): {missing}"
    return True, f"both scenario videos present"


CHECKS = [
    ("CUDA", check_cuda),
    ("Ports", check_ports),
    ("ffmpeg", check_ffmpeg),
    ("Routes", check_routes),
    ("Tile cache", check_tile_cache),
    ("Scenario videos", check_scenario_videos),
]


def main() -> None:
    all_ok = True
    for name, check in CHECKS:
        ok, detail = check()
        print(f"[{'PASS' if ok else 'FAIL'}] {name}: {detail}")
        all_ok = all_ok and ok

    print("\nAll checks passed -- ready for the demo." if all_ok else "\nSome checks failed -- see above before running the demo.")
    sys.exit(0 if all_ok else 1)


if __name__ == "__main__":
    main()
