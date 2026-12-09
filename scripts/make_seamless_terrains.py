#!/usr/bin/env python3
"""
Removes AI-generated edge vignetting / lighting gradients and makes all
512x512 terrain tiles 100% toroidally seamless (top<->bottom and left<->right)
using low-frequency illumination equalization + separable cosine border cross-fade.
"""
import glob
import math
import os
from PIL import Image, ImageChops, ImageFilter


def equalize_illumination(im: Image.Image, strength: float = 0.82) -> Image.Image:
    """Flatten slow spatial brightness/vignette gradients while preserving brushwork."""
    w, h = im.size
    rgb = im.convert("RGB")
    # Heavy blur captures only low-frequency vignette / uneven lighting
    low = rgb.filter(ImageFilter.GaussianBlur(radius=64))
    px = rgb.load()
    lpx = low.load()

    # Compute global mean RGB
    r_sum = g_sum = b_sum = 0
    for y in range(h):
        for x in range(w):
            r, g, b = lpx[x, y]
            r_sum += r
            g_sum += g
            b_sum += b
    n = w * h
    mr, mg, mb = r_sum / n, g_sum / n, b_sum / n

    out = Image.new("RGB", (w, h))
    opx = out.load()
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            lr, lg, lb = lpx[x, y]
            nr = r + (mr - lr) * strength
            ng = g + (mg - lg) * strength
            nb = b + (mb - lb) * strength
            opx[x, y] = (
                max(0, min(255, int(round(nr)))),
                max(0, min(255, int(round(ng)))),
                max(0, min(255, int(round(nb)))),
            )
    return out


def make_axis_seamless(im: Image.Image, axis: str, band: int = 56) -> Image.Image:
    """
    Offset image by half along `axis` so the raw seam lands in the middle,
    then cross-fade a smooth cosine band around the middle from the unshifted
    image (which is continuous at the middle). Offset back by half so the
    final outer edges are 100% seamless.
    """
    w, h = im.size
    if axis == "x":
        shifted = ImageChops.offset(im, w // 2, 0)
        mask = Image.new("L", (w, h), 0)
        mpx = mask.load()
        cx = w // 2
        for x in range(w):
            d = abs(x - cx)
            if d < band:
                # 1.0 at center seam -> 0.0 at +/- band
                t = 0.5 * (1.0 + math.cos(math.pi * d / band))
                val = int(round(t * 255))
                for y in range(h):
                    mpx[x, y] = val
        blended = Image.composite(im, shifted, mask)
        return ImageChops.offset(blended, w - w // 2, 0)
    else:
        shifted = ImageChops.offset(im, 0, h // 2)
        mask = Image.new("L", (w, h), 0)
        mpx = mask.load()
        cy = h // 2
        for y in range(h):
            d = abs(y - cy)
            if d < band:
                t = 0.5 * (1.0 + math.cos(math.pi * d / band))
                val = int(round(t * 255))
                for x in range(w):
                    mpx[x, y] = val
        blended = Image.composite(im, shifted, mask)
        return ImageChops.offset(blended, 0, h - h // 2)


def process_terrain(path: str) -> None:
    im = Image.open(path).convert("RGB")
    im = equalize_illumination(im, strength=0.82)
    im = make_axis_seamless(im, "x", band=58)
    im = make_axis_seamless(im, "y", band=58)
    im.save(path, "PNG", optimize=True)


def measure(path: str) -> str:
    im = Image.open(path).convert("RGB")
    w, h = im.size
    def avg(box):
        pxs = list(im.crop(box).getdata())
        return sum(r + g + b for r, g, b in pxs) / (3.0 * len(pxs))
    center = avg((w // 4, h // 4, 3 * w // 4, 3 * h // 4))
    top = avg((0, 0, w, 16))
    bot = avg((0, h - 16, w, h))
    left = avg((0, 0, 16, h))
    right = avg((w - 16, 0, w, h))
    r0 = list(im.crop((0, 0, w, 1)).getdata())
    r1 = list(im.crop((0, h - 1, w, h)).getdata())
    tb = sum(abs(a[0] - b[0]) + abs(a[1] - b[1]) + abs(a[2] - b[2]) for a, b in zip(r0, r1)) / (3.0 * w)
    c0 = list(im.crop((0, 0, 1, h)).getdata())
    c1 = list(im.crop((w - 1, 0, w, h)).getdata())
    lr = sum(abs(a[0] - b[0]) + abs(a[1] - b[1]) + abs(a[2] - b[2]) for a, b in zip(c0, c1)) / (3.0 * h)
    return f"{os.path.basename(path):26s} center={center:5.1f} top={top:5.1f} bot={bot:5.1f} L={left:5.1f} R={right:5.1f} | TB_seam={tb:4.1f} LR_seam={lr:4.1f}"


if __name__ == "__main__":
    paths = sorted(glob.glob("public/assets/sprites/terrain_*.png"))
    for p in paths:
        process_terrain(p)
        print(measure(p))
