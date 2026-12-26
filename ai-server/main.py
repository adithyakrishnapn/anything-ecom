#!/usr/bin/env python3
"""
PixForge-inspired local AI image editing server for anything-ecom.

All downloaded ONNX models are stored locally in `ai-server/models/` (gitignored)
by setting `U2NET_HOME` before importing `rembg`.
"""

from __future__ import annotations

import importlib.util
import io
import os
import time
from pathlib import Path
from typing import Any

# Force rembg / pooch model downloads into the local gitignored folder
BASE_DIR = Path(__file__).resolve().parent
MODELS_DIR = BASE_DIR / "models"
MODELS_DIR.mkdir(parents=True, exist_ok=True)
os.environ.setdefault("U2NET_HOME", str(MODELS_DIR))
os.environ.setdefault("XDG_CACHE_HOME", str(MODELS_DIR))

import numpy as np
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from PIL import Image, ImageEnhance, ImageFilter, ImageOps

# Lazy-load rembg so the server starts in <1s instead of waiting on numba/scipy JIT import
REMBG_AVAILABLE = (
    importlib.util.find_spec("rembg") is not None
    and importlib.util.find_spec("onnxruntime") is not None
)
REMBG_ERROR = "" if REMBG_AVAILABLE else "rembg or onnxruntime not installed"
_rembg_new_session = None
_rembg_remove = None

AVAILABLE_MODELS: list[dict[str, str]] = [
    {
        "id": "u2netp",
        "name": "U2Net-P (Fast)",
        "description": "Lightweight & fast product background removal (~4.7 MB).",
        "filename": "u2netp.onnx",
    },
    {
        "id": "u2net",
        "name": "U2Net (Balanced)",
        "description": "Higher detail edges for apparel & complex items (~176 MB).",
        "filename": "u2net.onnx",
    },
    {
        "id": "silueta",
        "name": "Silueta (Lite)",
        "description": "Compact general-purpose foreground extractor (~43 MB).",
        "filename": "silueta.onnx",
    },
]

_SESSION_CACHE: dict[str, Any] = {}

app = FastAPI(title="anything-ecom PixForge AI Image Server", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def _get_rembg_session(model_id: str):
    global _rembg_new_session, _rembg_remove, REMBG_AVAILABLE, REMBG_ERROR
    if _rembg_new_session is None or _rembg_remove is None:
        try:
            from rembg import new_session, remove as rembg_remove  # type: ignore

            _rembg_new_session = new_session
            _rembg_remove = rembg_remove
            REMBG_AVAILABLE = True
            REMBG_ERROR = ""
        except Exception as exc:
            REMBG_AVAILABLE = False
            REMBG_ERROR = str(exc)
            raise HTTPException(
                status_code=503,
                detail=(
                    "AI background removal requires `rembg` and `onnxruntime`. "
                    f"Run: pnpm run setup:ai ({exc})"
                ),
            )
    valid_ids = {m["id"] for m in AVAILABLE_MODELS}
    chosen = model_id if model_id in valid_ids else "u2netp"
    if chosen not in _SESSION_CACHE:
        _SESSION_CACHE[chosen] = _rembg_new_session(chosen)
    return chosen, _SESSION_CACHE[chosen]


def _parse_hex_color(raw: str) -> tuple[int, int, int, int] | None:
    cleaned = raw.strip().lower()
    if not cleaned or cleaned == "transparent" or cleaned == "none":
        return None
    if cleaned.startswith("#"):
        cleaned = cleaned[1:]
    if len(cleaned) == 3:
        cleaned = "".join(ch * 2 for ch in cleaned)
    if len(cleaned) != 6:
        return None
    try:
        r = int(cleaned[0:2], 16)
        g = int(cleaned[2:4], 16)
        b = int(cleaned[4:6], 16)
        return (r, g, b, 255)
    except ValueError:
        return None


def _trim_transparent(img: Image.Image) -> Image.Image:
    if img.mode != "RGBA":
        img = img.convert("RGBA")
    alpha = np.array(img.getchannel("A"))
    ys, xs = np.where(alpha > 10)
    if len(xs) == 0 or len(ys) == 0:
        return img
    return img.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))


def _target_canvas_size(w: int, h: int, aspect_ratio: str) -> tuple[int, int]:
    if aspect_ratio == "1:1":
        side = max(w, h)
        return (side, side)
    if aspect_ratio == "4:5":
        target_ratio = 4 / 5
        if w / h > target_ratio:
            return (w, int(round(w / target_ratio)))
        return (int(round(h * target_ratio)), h)
    if aspect_ratio == "16:9":
        target_ratio = 16 / 9
        if w / h > target_ratio:
            return (w, int(round(w / target_ratio)))
        return (int(round(h * target_ratio)), h)
    return (w, h)


def _compose_on_canvas(
    img: Image.Image,
    aspect_ratio: str,
    padding_pct: float,
    bg_rgba: tuple[int, int, int, int] | None,
    add_shadow: bool,
    shadow_opacity: int,
    trimmed: bool,
) -> Image.Image:
    src = img.convert("RGBA")
    if trimmed:
        src = _trim_transparent(src)

    sw, sh = src.size
    pad_frac = max(0.0, min(0.4, padding_pct / 100.0))
    canvas_w = int(round(sw / (1.0 - 2.0 * pad_frac))) if pad_frac > 0 else sw
    canvas_h = int(round(sh / (1.0 - 2.0 * pad_frac))) if pad_frac > 0 else sh
    canvas_w, canvas_h = _target_canvas_size(canvas_w, canvas_h, aspect_ratio)

    # Fit subject inside padded area
    max_w = max(1, int(round(canvas_w * (1.0 - 2.0 * pad_frac))))
    max_h = max(1, int(round(canvas_h * (1.0 - 2.0 * pad_frac))))
    scale = min(max_w / max(1, sw), max_h / max(1, sh))
    if scale != 1.0:
        nw = max(1, int(round(sw * scale)))
        nh = max(1, int(round(sh * scale)))
        src = src.resize((nw, nh), Image.Resampling.LANCZOS)
        sw, sh = nw, nh

    ox = (canvas_w - sw) // 2
    oy = (canvas_h - sh) // 2

    canvas_bg = bg_rgba if bg_rgba is not None else (0, 0, 0, 0)
    canvas = Image.new("RGBA", (canvas_w, canvas_h), canvas_bg)

    if add_shadow and trimmed:
        opacity = max(0.0, min(1.0, shadow_opacity / 100.0))
        alpha = src.getchannel("A")
        shadow_layer = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
        shadow_mask = Image.new("L", (canvas_w, canvas_h), 0)
        offset_y = max(4, int(round(sh * 0.03)))
        shadow_mask.paste(alpha, (ox, min(canvas_h - 1, oy + offset_y)))
        blur_radius = max(8, int(round(min(canvas_w, canvas_h) * 0.035)))
        shadow_mask = shadow_mask.filter(ImageFilter.GaussianBlur(radius=blur_radius))
        scaled_mask = shadow_mask.point(lambda p: int(p * opacity))
        shadow_color = Image.new("RGBA", (canvas_w, canvas_h), (15, 23, 42, 255))
        shadow_layer.paste(shadow_color, (0, 0), scaled_mask)
        canvas = Image.alpha_composite(canvas, shadow_layer)

    canvas.alpha_composite(src, (ox, oy))
    return canvas


def _apply_enhancements(
    img: Image.Image,
    auto_enhance: bool,
    brightness: float,
    contrast: float,
    sharpness: float,
    saturation: float,
) -> Image.Image:
    alpha = img.getchannel("A") if img.mode == "RGBA" else None
    rgb = img.convert("RGB")

    if auto_enhance:
        rgb = ImageOps.autocontrast(rgb, cutoff=1)

    if abs(brightness - 1.0) > 0.01:
        rgb = ImageEnhance.Brightness(rgb).enhance(max(0.2, min(2.0, brightness)))
    if abs(contrast - 1.0) > 0.01:
        rgb = ImageEnhance.Contrast(rgb).enhance(max(0.2, min(2.0, contrast)))
    if abs(saturation - 1.0) > 0.01:
        rgb = ImageEnhance.Color(rgb).enhance(max(0.0, min(2.5, saturation)))
    if abs(sharpness - 1.0) > 0.01:
        rgb = ImageEnhance.Sharpness(rgb).enhance(max(0.0, min(3.0, sharpness)))

    if alpha is not None:
        out = rgb.convert("RGBA")
        out.putalpha(alpha)
        return out
    return rgb


def _list_models_status() -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    for m in AVAILABLE_MODELS:
        model_path = MODELS_DIR / m["filename"]
        items.append(
            {
                "id": m["id"],
                "name": m["name"],
                "description": m["description"],
                "downloaded": model_path.exists(),
                "sizeBytes": model_path.stat().st_size if model_path.exists() else 0,
            }
        )
    return items


@app.get("/health")
def health():
    return {
        "status": "ok",
        "rembgAvailable": REMBG_AVAILABLE,
        "rembgError": REMBG_ERROR or None,
        "modelsDir": str(MODELS_DIR),
        "models": _list_models_status(),
    }


@app.get("/models")
def list_models():
    return {"modelsDir": str(MODELS_DIR), "models": _list_models_status()}


@app.post("/models/download")
def download_model(model: str = Form("u2netp")):
    chosen, _ = _get_rembg_session(model)
    return {"ok": True, "model": chosen, "models": _list_models_status()}


@app.post("/process")
async def process_image(
    file: UploadFile = File(...),
    remove_bg: bool = Form(False),
    model: str = Form("u2netp"),
    bg_color: str = Form("transparent"),
    padding_pct: float = Form(8.0),
    add_shadow: bool = Form(False),
    shadow_opacity: int = Form(28),
    aspect_ratio: str = Form("original"),
    brightness: float = Form(1.0),
    contrast: float = Form(1.0),
    sharpness: float = Form(1.0),
    saturation: float = Form(1.0),
    auto_enhance: bool = Form(False),
    output_format: str = Form("webp"),
    quality: int = Form(90),
):
    started = time.perf_counter()
    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Empty image upload")

    try:
        img = ImageOps.exif_transpose(Image.open(io.BytesIO(raw_bytes)))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid image: {exc}")

    used_model = "none"
    if remove_bg:
        chosen, session = _get_rembg_session(model)
        used_model = chosen
        if _rembg_remove is None:
            raise HTTPException(status_code=503, detail="rembg unavailable")
        result_bytes = _rembg_remove(raw_bytes, session=session)
        img = Image.open(io.BytesIO(result_bytes)).convert("RGBA")
    else:
        img = img.convert("RGBA")

    img = _apply_enhancements(
        img,
        auto_enhance=auto_enhance,
        brightness=brightness,
        contrast=contrast,
        sharpness=sharpness,
        saturation=saturation,
    )

    bg_rgba = _parse_hex_color(bg_color)
    fmt = output_format.lower().strip()
    if fmt in ("jpg", "jpeg") and bg_rgba is None:
        bg_rgba = (255, 255, 255, 255)

    needs_canvas = (
        remove_bg
        or bg_rgba is not None
        or aspect_ratio != "original"
        or padding_pct > 0
        or add_shadow
    )
    if needs_canvas:
        img = _compose_on_canvas(
            img=img,
            aspect_ratio=aspect_ratio,
            padding_pct=padding_pct,
            bg_rgba=bg_rgba,
            add_shadow=add_shadow,
            shadow_opacity=shadow_opacity,
            trimmed=remove_bg,
        )

    out_buf = io.BytesIO()
    q = max(50, min(100, int(quality)))
    if fmt in ("jpg", "jpeg"):
        img.convert("RGB").save(out_buf, format="JPEG", quality=q, optimize=True)
        media_type = "image/jpeg"
    elif fmt == "png":
        img.save(out_buf, format="PNG", optimize=True)
        media_type = "image/png"
    else:
        img.save(out_buf, format="WEBP", quality=q)
        media_type = "image/webp"

    elapsed_ms = int((time.perf_counter() - started) * 1000)
    return Response(
        content=out_buf.getvalue(),
        media_type=media_type,
        headers={
            "X-AI-Model": used_model,
            "X-Processing-Ms": str(elapsed_ms),
            "Cache-Control": "no-store",
        },
    )
