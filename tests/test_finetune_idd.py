import pytest

from scripts.finetune_idd import (
    TARGET_CLASSES,
    convert_split,
    convert_xml_to_yolo_lines,
    parse_voc_xml,
    unknown_labels,
    voc_box_to_yolo,
    write_data_yaml,
)


def _voc(width, height, objects):
    obj_xml = "".join(
        f"<object><name>{name}</name><bndbox>"
        f"<xmin>{x0}</xmin><ymin>{y0}</ymin><xmax>{x1}</xmax><ymax>{y1}</ymax>"
        f"</bndbox></object>"
        for name, x0, y0, x1, y1 in objects
    )
    return f"<annotation><size><width>{width}</width><height>{height}</height></size>{obj_xml}</annotation>"


def test_parse_voc_xml_reads_size_and_boxes():
    xml = _voc(1280, 720, [("car", 100, 200, 300, 400)])
    w, h, objs = parse_voc_xml(xml)
    assert (w, h) == (1280, 720)
    assert objs == [("car", 100.0, 200.0, 300.0, 400.0)]


def test_voc_box_to_yolo_center_and_size_normalized():
    cx, cy, bw, bh = voc_box_to_yolo(100, 100, 300, 300, 1000, 1000)
    assert cx == pytest.approx(0.2)  # center at 200/1000
    assert cy == pytest.approx(0.2)
    assert bw == pytest.approx(0.2)  # width 200/1000
    assert bh == pytest.approx(0.2)


def test_voc_box_to_yolo_clamps_out_of_frame_coords():
    # box overruns the right/bottom edge -> clamped to the frame
    cx, cy, bw, bh = voc_box_to_yolo(-50, -50, 1200, 1200, 1000, 1000)
    assert 0.0 <= cx <= 1.0 and 0.0 <= cy <= 1.0
    assert bw == pytest.approx(1.0) and bh == pytest.approx(1.0)


def test_voc_box_to_yolo_rejects_bad_size():
    with pytest.raises(ValueError):
        voc_box_to_yolo(0, 0, 10, 10, 0, 100)


def test_convert_maps_known_classes_to_target_indices():
    # person=0, car=2, autorickshaw=6 in TARGET_CLASSES
    assert TARGET_CLASSES.index("person") == 0
    assert TARGET_CLASSES.index("car") == 2
    assert TARGET_CLASSES.index("autorickshaw") == 6

    xml = _voc(1000, 1000, [("car", 0, 0, 100, 100), ("autorickshaw", 500, 500, 600, 600), ("person", 0, 0, 50, 200)])
    lines = convert_xml_to_yolo_lines(xml)
    idxs = sorted(int(line.split()[0]) for line in lines)
    assert idxs == [0, 2, 6]


def test_convert_folds_rider_into_person():
    xml = _voc(1000, 1000, [("rider", 100, 100, 200, 400)])
    lines = convert_xml_to_yolo_lines(xml)
    assert len(lines) == 1
    assert lines[0].split()[0] == str(TARGET_CLASSES.index("person"))


def test_convert_drops_none_mapped_and_unknown_classes():
    xml = _voc(1000, 1000, [("traffic sign", 0, 0, 10, 10), ("banana", 0, 0, 10, 10), ("car", 0, 0, 100, 100)])
    lines = convert_xml_to_yolo_lines(xml)
    # traffic sign is mapped to None, banana is unknown -> both dropped; only car survives
    assert len(lines) == 1
    assert lines[0].split()[0] == str(TARGET_CLASSES.index("car"))


def test_unknown_labels_surfaces_names_absent_from_the_map():
    xml = _voc(1000, 1000, [("car", 0, 0, 10, 10), ("banana", 0, 0, 10, 10), ("scooter", 0, 0, 10, 10)])
    assert unknown_labels(xml) == {"banana", "scooter"}


def test_write_data_yaml_lists_all_seven_classes(tmp_path):
    dest = write_data_yaml(tmp_path)
    text = dest.read_text(encoding="utf-8")
    assert "nc: 7" in text
    assert "6: autorickshaw" in text
    assert "0: person" in text


def test_convert_split_writes_labels_and_reports_unknowns(tmp_path):
    images_dir = tmp_path / "img"
    ann_dir = tmp_path / "ann"
    images_dir.mkdir()
    ann_dir.mkdir()
    # one image + annotation with a known + an unknown label
    (images_dir / "frame1.jpg").write_bytes(b"\xff\xd8\xff\xd9")  # minimal non-empty stub
    (ann_dir / "frame1.xml").write_text(_voc(1000, 1000, [("car", 0, 0, 100, 100), ("mystery", 0, 0, 10, 10)]), encoding="utf-8")

    stats = convert_split(images_dir, ann_dir, tmp_path / "out", "train")
    assert stats["images"] == 1
    assert stats["boxes"] == 1  # only the car; mystery dropped
    assert stats["unknown_labels"] == ["mystery"]

    label_file = tmp_path / "out" / "labels" / "train" / "frame1.txt"
    assert label_file.exists()
    assert label_file.read_text(encoding="utf-8").split()[0] == str(TARGET_CLASSES.index("car"))
    assert (tmp_path / "out" / "images" / "train" / "frame1.jpg").exists()
