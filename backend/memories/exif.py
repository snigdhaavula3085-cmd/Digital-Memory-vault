"""EXIF metadata and original capture date extraction for uploaded photographs."""

from datetime import date, datetime
import io
from typing import Any


def extract_image_metadata(file_obj) -> dict[str, Any]:
    """Extracts original EXIF capture date, camera info, and dimensions when available."""
    meta: dict[str, Any] = {
        "captured_date": None,
        "captured_time": None,
        "width": None,
        "height": None,
        "camera_make": "",
        "camera_model": "",
        "exif_datetime": "",
    }
    if file_obj is None:
        return meta

    pos = file_obj.tell() if hasattr(file_obj, "tell") else None
    try:
        from PIL import ExifTags, Image

        if hasattr(file_obj, "seek"):
            file_obj.seek(0)
        raw_bytes = file_obj.read()
        img = Image.open(io.BytesIO(raw_bytes))
        meta["width"], meta["height"] = img.size

        exif_data = img.getexif()
        if exif_data:
            tag_map = {ExifTags.TAGS.get(k, k): v for k, v in exif_data.items()}
            # Also check Exif IFD (sub-IFD 0x8769) where DateTimeOriginal commonly lives in modern cameras
            try:
                exif_ifd = exif_data.get_ifd(0x8769)
                for k, v in exif_ifd.items():
                    tag_map[ExifTags.TAGS.get(k, k)] = v
            except Exception:
                pass

            meta["camera_make"] = str(tag_map.get("Make", "") or "").strip()
            meta["camera_model"] = str(tag_map.get("Model", "") or "").strip()

            dt_str = (
                tag_map.get("DateTimeOriginal")
                or tag_map.get("DateTimeDigitized")
                or tag_map.get("DateTime")
            )
            if isinstance(dt_str, bytes):
                dt_str = dt_str.decode("utf-8", errors="ignore")
            if isinstance(dt_str, str) and dt_str.strip():
                meta["exif_datetime"] = dt_str.strip()
                for fmt in ("%Y:%m:%d %H:%M:%S", "%Y-%m-%d %H:%M:%S", "%Y:%m:%d", "%Y-%m-%d"):
                    try:
                        parsed_dt = datetime.strptime(dt_str.strip()[:19], fmt)
                        if date(1900, 1, 1) <= parsed_dt.date() <= date(2100, 12, 31):
                            meta["captured_date"] = parsed_dt.date()
                            if "%H:%M:%S" in fmt:
                                meta["captured_time"] = parsed_dt.time()
                            break
                    except ValueError:
                        continue
    except Exception:
        pass
    finally:
        if pos is not None and hasattr(file_obj, "seek"):
            file_obj.seek(pos)

    return meta
