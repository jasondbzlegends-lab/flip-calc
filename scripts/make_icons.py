#!/usr/bin/env python3
"""Generate PNG app icons without third-party libraries."""
import math
import os
import struct
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "icons")


def write_png(path, w, h, pixel):
    raw = bytearray()
    for y in range(h):
        raw.append(0)
        for x in range(w):
            raw.extend(pixel(x, y, w, h))

    def chunk(tag, data):
        return (
            struct.pack(">I", len(data))
            + tag
            + data
            + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    ihdr = struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)
    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", zlib.compress(bytes(raw), 9))
        + chunk(b"IEND", b"")
    )
    with open(path, "wb") as f:
        f.write(png)


def lerp(a, b, t):
    return int(a + (b - a) * t)


def mix(c1, c2, t):
    return tuple(lerp(c1[i], c2[i], t) for i in range(3)) + (255,)


def in_round_rect(x, y, l, t, r, b, rad):
    if x < l or x > r or y < t or y > b:
        return False
    cx = min(max(x, l + rad), r - rad)
    cy = min(max(y, t + rad), b - rad)
    if (x < l + rad or x > r - rad) and (y < t + rad or y > b - rad):
        return (x - cx) ** 2 + (y - cy) ** 2 <= rad ** 2
    return True


def icon_pixel(x, y, w, h):
    # Dark rounded tile
    pad = w * 0.04
    if not in_round_rect(x + 0.5, y + 0.5, pad, pad, w - pad, h - pad, w * 0.22):
        return (0, 0, 0, 0)

    nx, ny = x / w, y / h
    bg = mix((12, 16, 24), (18, 28, 38), ny)

    # Soft mint glow
    gx, gy = 0.5, 0.42
    d = math.hypot(nx - gx, ny - gy)
    glow = max(0.0, 1.0 - d / 0.55)
    bg = mix(bg[:3], (46, 196, 132), glow * 0.18)

    # Trading card
    cl, ct, cr, cb = w * 0.28, h * 0.18, w * 0.72, h * 0.78
    if in_round_rect(x, y, cl, ct, cr, cb, w * 0.045):
        card = mix((232, 238, 246), (198, 214, 230), (y - ct) / (cb - ct))
        # Inner photo window
        il, it, ir, ib = w * 0.34, h * 0.26, w * 0.66, h * 0.58
        if in_round_rect(x, y, il, it, ir, ib, w * 0.02):
            photo = mix((28, 92, 78), (62, 196, 140), (y - it) / max(1, ib - it))
            # Simple player silhouette
            hx, hy, hr = w * 0.50, h * 0.36, w * 0.055
            if (x - hx) ** 2 + (y - hy) ** 2 <= hr ** 2:
                photo = (236, 244, 240, 255)
            elif y > h * 0.42 and abs(x - w * 0.50) < w * 0.09 + (y - h * 0.42) * 0.15:
                photo = (220, 236, 228, 255)
            card = photo
        # Name bar
        if h * 0.62 < y < h * 0.68 and w * 0.36 < x < w * 0.64:
            card = (24, 32, 44, 255)
        return card

    # Bid chip
    cx, cy, rad = w * 0.70, h * 0.74, w * 0.13
    if (x - cx) ** 2 + (y - cy) ** 2 <= rad ** 2:
        return (62, 224, 143, 255)
    if (x - cx) ** 2 + (y - cy) ** 2 <= (rad + w * 0.018) ** 2:
        return (18, 28, 24, 255)

    return bg


def main():
    os.makedirs(OUT, exist_ok=True)
    sizes = {
        "icon-192.png": 192,
        "icon-512.png": 512,
        "apple-touch-icon.png": 180,
        "favicon-32.png": 32,
    }
    for name, size in sizes.items():
        write_png(os.path.join(OUT, name), size, size, icon_pixel)
        print("wrote", name)


if __name__ == "__main__":
    main()
