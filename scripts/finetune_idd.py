"""IDD fine-tuning scaffold (plan.md §13 E10-T4, stretch/optional).

Purpose: COCO (and therefore stock YOLO11) has no auto-rickshaw class, so the
demo detector currently mis-maps auto-rickshaws to car/truck (a known
limitation, plan.md §15). This trains a fine-tuned detector on the India
Driving Dataset (IDD Detection) that keeps the existing six COCO class names
and adds a seventh, `autorickshaw`.

Scope (per user decision 2026-07-18): the fine-tuned model is an **experiment /
report artifact** -- it is NOT swapped into the live demo, so GATE-A/GATE-B
calibration (tuned against stock yolo11s) is left untouched. Produces a model +
a val() mAP report to cite; wiring it into `configs/cameras/*.yaml` would be a
separate task requiring a full re-verification of both gates.

**This is a scaffold, like E8-T1's data tooling: everything scriptable is here,
but IDD itself needs a manual academic-registration download (see
docs/data_checklist.md §7), and the IDD class names / on-disk layout below must
be verified against the actual download before the first real run** -- IDD's
annotation format has shifted between releases, so `IDD_CLASS_MAP` and the
directory assumptions are written to be edited, not trusted blind.

Usage:
    # 1. convert IDD VOC-XML annotations -> YOLO txt labels (per split)
    venv\\Scripts\\python.exe scripts\\finetune_idd.py convert \\
        --images data/raw/idd/JPEGImages/train --annotations data/raw/idd/Annotations/train \\
        --out data/idd_yolo --split train
    # (repeat with --split val)

    # 2. write the dataset descriptor
    venv\\Scripts\\python.exe scripts\\finetune_idd.py data-yaml --out data/idd_yolo

    # 3. fine-tune
    venv\\Scripts\\python.exe scripts\\finetune_idd.py train --data data/idd_yolo/idd.yaml --epochs 50

    # 4. report mAP (this is where an honest, citable mAP number comes from)
    venv\\Scripts\\python.exe scripts\\finetune_idd.py val \\
        --weights runs/detect/idd_finetune/weights/best.pt --data data/idd_yolo/idd.yaml
"""

from __future__ import annotations

import argparse
import shutil
import xml.etree.ElementTree as ET
from pathlib import Path

# Index order deliberately mirrors services/detection/detector.py::DEFAULT_CLASSES
# (person, bicycle, car, motorcycle, bus, truck) so the six shared classes keep
# their familiar names; `autorickshaw` is appended as the new seventh class.
TARGET_CLASSES = ["person", "bicycle", "car", "motorcycle", "bus", "truck", "autorickshaw"]

# Maps an IDD source label -> one of TARGET_CLASSES, or None to drop it.
# **VERIFY THESE NAMES against the real IDD label files before a real run** --
# they're the commonly-seen IDD Detection labels, but casing/spelling varies by
# release. `rider` (a person on a two/three-wheeler) is folded into `person`;
# non-road-user labels are dropped. Edit freely.
IDD_CLASS_MAP: dict[str, str | None] = {
    "person": "person",
    "rider": "person",
    "bicycle": "bicycle",
    "motorcycle": "motorcycle",
    "car": "car",
    "bus": "bus",
    "truck": "truck",
    "autorickshaw": "autorickshaw",
    "auto rickshaw": "autorickshaw",
    "vehicle fallback": None,
    "caravan": None,
    "trailer": None,
    "train": None,
    "animal": None,
    "traffic sign": None,
    "traffic light": None,
}

DEFAULT_DATASET_DIR = Path("data/idd_yolo")
DEFAULT_BASE_WEIGHTS = "models/yolo11s.pt"
DEFAULT_IMGSZ = 960  # matches the running detector's imgsz


def parse_voc_xml(xml_text: str) -> tuple[int, int, list[tuple[str, float, float, float, float]]]:
    """Parse a Pascal-VOC annotation into (width, height, [(name, xmin, ymin, xmax, ymax), ...])."""
    root = ET.fromstring(xml_text)
    size = root.find("size")
    if size is None:
        raise ValueError("VOC annotation missing <size>")
    width = int(float(size.findtext("width") or 0))
    height = int(float(size.findtext("height") or 0))

    objects: list[tuple[str, float, float, float, float]] = []
    for obj in root.findall("object"):
        name = (obj.findtext("name") or "").strip()
        box = obj.find("bndbox")
        if not name or box is None:
            continue
        objects.append(
            (
                name,
                float(box.findtext("xmin") or 0),
                float(box.findtext("ymin") or 0),
                float(box.findtext("xmax") or 0),
                float(box.findtext("ymax") or 0),
            )
        )
    return width, height, objects


def voc_box_to_yolo(
    xmin: float, ymin: float, xmax: float, ymax: float, width: int, height: int
) -> tuple[float, float, float, float]:
    """Convert an absolute VOC box to normalized YOLO (cx, cy, w, h), clamped to [0, 1]."""
    if width <= 0 or height <= 0:
        raise ValueError(f"invalid image size {width}x{height}")
    xmin, xmax = sorted((xmin, xmax))
    ymin, ymax = sorted((ymin, ymax))
    xmin = max(0.0, min(xmin, width))
    xmax = max(0.0, min(xmax, width))
    ymin = max(0.0, min(ymin, height))
    ymax = max(0.0, min(ymax, height))
    cx = (xmin + xmax) / 2 / width
    cy = (ymin + ymax) / 2 / height
    bw = (xmax - xmin) / width
    bh = (ymax - ymin) / height
    return cx, cy, bw, bh


def convert_xml_to_yolo_lines(
    xml_text: str,
    class_map: dict[str, str | None] = IDD_CLASS_MAP,
    class_names: list[str] = TARGET_CLASSES,
) -> list[str]:
    """Turn one VOC annotation into YOLO label lines. Unmapped/None-mapped classes
    and zero-area boxes are dropped. A class name present in the XML but absent
    from `class_map` is also dropped (with no crash) -- but the caller should
    surface unknown names so the map can be completed; see `convert_split`."""
    width, height, objects = parse_voc_xml(xml_text)
    name_to_index = {name: i for i, name in enumerate(class_names)}

    lines: list[str] = []
    for name, xmin, ymin, xmax, ymax in objects:
        target = class_map.get(name)
        if target is None:
            continue
        cx, cy, bw, bh = voc_box_to_yolo(xmin, ymin, xmax, ymax, width, height)
        if bw <= 0 or bh <= 0:
            continue
        lines.append(f"{name_to_index[target]} {cx:.6f} {cy:.6f} {bw:.6f} {bh:.6f}")
    return lines


def unknown_labels(xml_text: str, class_map: dict[str, str | None] = IDD_CLASS_MAP) -> set[str]:
    """Labels present in the XML that aren't keys of the class map -- these are
    silently dropped by the converter, so the caller can warn about them."""
    _, _, objects = parse_voc_xml(xml_text)
    return {name for name, *_ in objects if name not in class_map}


def convert_split(images_dir: Path, annotations_dir: Path, out_dir: Path, split: str, copy_images: bool = True) -> dict:
    """Walk one IDD split, writing YOLO labels (and, by default, copying images)
    into the standard `out_dir/{images,labels}/{split}/` layout ultralytics
    expects. Returns counts + any unknown labels seen (so the map can be fixed)."""
    out_images = out_dir / "images" / split
    out_labels = out_dir / "labels" / split
    out_images.mkdir(parents=True, exist_ok=True)
    out_labels.mkdir(parents=True, exist_ok=True)

    seen_unknown: set[str] = set()
    n_images = n_boxes = 0
    for ann_path in sorted(annotations_dir.glob("*.xml")):
        xml_text = ann_path.read_text(encoding="utf-8")
        seen_unknown |= unknown_labels(xml_text)
        lines = convert_xml_to_yolo_lines(xml_text)

        image_path = _find_image(images_dir, ann_path.stem)
        if image_path is None:
            continue
        (out_labels / f"{ann_path.stem}.txt").write_text("\n".join(lines), encoding="utf-8")
        dest_image = out_images / image_path.name
        if copy_images and not dest_image.exists():
            shutil.copy2(image_path, dest_image)
        n_images += 1
        n_boxes += len(lines)

    return {"split": split, "images": n_images, "boxes": n_boxes, "unknown_labels": sorted(seen_unknown)}


def _find_image(images_dir: Path, stem: str) -> Path | None:
    for ext in (".jpg", ".jpeg", ".png"):
        candidate = images_dir / f"{stem}{ext}"
        if candidate.exists():
            return candidate
    return None


def write_data_yaml(out_dir: Path, class_names: list[str] = TARGET_CLASSES) -> Path:
    """Write the ultralytics dataset descriptor. `path` is absolute so training
    can be launched from anywhere."""
    lines = [
        f"path: {out_dir.resolve().as_posix()}",
        "train: images/train",
        "val: images/val",
        f"nc: {len(class_names)}",
        "names:",
        *[f"  {i}: {name}" for i, name in enumerate(class_names)],
        "",
    ]
    dest = out_dir / "idd.yaml"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text("\n".join(lines), encoding="utf-8")
    return dest


def train(data_yaml: str, base_weights: str, epochs: int, imgsz: int, freeze: int | None, name: str) -> None:
    from ultralytics import YOLO

    model = YOLO(base_weights)  # ultralytics re-inits the detection head for the new class count
    model.train(data=data_yaml, epochs=epochs, imgsz=imgsz, freeze=freeze, name=name)


def validate(weights: str, data_yaml: str, imgsz: int) -> None:
    from ultralytics import YOLO

    metrics = YOLO(weights).val(data=data_yaml, imgsz=imgsz)
    box = metrics.box
    print("\n=== IDD fine-tune val metrics ===")
    print(f"mAP@0.5:      {box.map50:.4f}")
    print(f"mAP@0.5:0.95: {box.map:.4f}")
    for i, name in enumerate(TARGET_CLASSES):
        try:
            print(f"  {name:<14} AP@0.5:0.95 = {box.maps[i]:.4f}")
        except (IndexError, TypeError):
            pass


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)

    p_convert = sub.add_parser("convert", help="IDD VOC-XML -> YOLO labels for one split")
    p_convert.add_argument("--images", required=True, type=Path)
    p_convert.add_argument("--annotations", required=True, type=Path)
    p_convert.add_argument("--out", type=Path, default=DEFAULT_DATASET_DIR)
    p_convert.add_argument("--split", required=True, choices=["train", "val"])
    p_convert.add_argument("--no-copy-images", action="store_true", help="write labels only, don't copy images")

    p_yaml = sub.add_parser("data-yaml", help="write the ultralytics dataset descriptor")
    p_yaml.add_argument("--out", type=Path, default=DEFAULT_DATASET_DIR)

    p_train = sub.add_parser("train", help="fine-tune the detector")
    p_train.add_argument("--data", required=True)
    p_train.add_argument("--base-weights", default=DEFAULT_BASE_WEIGHTS)
    p_train.add_argument("--epochs", type=int, default=50)
    p_train.add_argument("--imgsz", type=int, default=DEFAULT_IMGSZ)
    p_train.add_argument("--freeze", type=int, default=None, help="freeze first N layers (e.g. 10 = backbone) for small data")
    p_train.add_argument("--name", default="idd_finetune")

    p_val = sub.add_parser("val", help="report mAP for a fine-tuned model")
    p_val.add_argument("--weights", required=True)
    p_val.add_argument("--data", required=True)
    p_val.add_argument("--imgsz", type=int, default=DEFAULT_IMGSZ)

    args = parser.parse_args()

    if args.command == "convert":
        stats = convert_split(args.images, args.annotations, args.out, args.split, copy_images=not args.no_copy_images)
        print(f"[{stats['split']}] {stats['images']} images, {stats['boxes']} boxes -> {args.out}")
        if stats["unknown_labels"]:
            print(f"WARNING: dropped unmapped IDD labels (add them to IDD_CLASS_MAP): {stats['unknown_labels']}")
    elif args.command == "data-yaml":
        print(f"wrote {write_data_yaml(args.out)}")
    elif args.command == "train":
        train(args.data, args.base_weights, args.epochs, args.imgsz, args.freeze, args.name)
    elif args.command == "val":
        validate(args.weights, args.data, args.imgsz)


if __name__ == "__main__":
    main()
