#!/usr/bin/env python3
"""
Automatic Contact-Sheet Slicer & Background Remover for Top-Gun 1918 (4x Ghibli Watercolor).
- Flood-fills pure/near-white background ONLY from outer image borders (protects interior white roundels/crosses/parachutes/clouds).
- Softly de-fringes 1px border halo for clean watercolor ink edges over any terrain.
- Detects distinct sprites via Connected Components (immune to AI grid drift!), sorts strictly left-to-right,
  crops tightly, and centers each sprite into its exact 4x HD canvas.
"""

from collections import deque
import json
import os
import sys
from PIL import Image


def remove_white_bg_floodfill(img: Image.Image) -> Image.Image:
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()

    def is_bg_candidate(r: int, g: int, b: int) -> bool:
        hi = max(r, g, b)
        lo = min(r, g, b)
        return lo >= 228 and (hi - lo) <= 24

    visited = bytearray(w * h)
    q = deque()

    # Seed BFS from all 4 outer borders
    for x in range(w):
        for y in (0, h - 1):
            r, g, b, _ = px[x, y]
            if is_bg_candidate(r, g, b):
                idx = y * w + x
                if not visited[idx]:
                    visited[idx] = 1
                    q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            r, g, b, _ = px[x, y]
            if is_bg_candidate(r, g, b):
                idx = y * w + x
                if not visited[idx]:
                    visited[idx] = 1
                    q.append((x, y))

    while q:
        x, y = q.popleft()
        px[x, y] = (0, 0, 0, 0)
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                idx = ny * w + nx
                if not visited[idx]:
                    r, g, b, _ = px[nx, ny]
                    if is_bg_candidate(r, g, b):
                        visited[idx] = 1
                        q.append((nx, ny))

    # Gentle 1-pass anti-halo feathering on pixels directly touching removed background
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            if (
                visited[(y - 1) * w + x]
                or visited[(y + 1) * w + x]
                or visited[y * w + (x - 1)]
                or visited[y * w + (x + 1)]
            ):
                hi = max(r, g, b)
                lo = min(r, g, b)
                avg = (r + g + b) // 3
                if avg >= 200 and (hi - lo) <= 32:
                    new_a = max(0, min(255, int((236 - avg) * 6)))
                    px[x, y] = (r, g, b, new_a)

    return rgba


def find_sprite_bboxes(rgba: Image.Image, min_area_ratio: float = 0.002) -> list[tuple[int, int, int, int]]:
    scale = 4
    w, h = rgba.size
    sw, sh = max(1, w // scale), max(1, h // scale)
    alpha_small = rgba.split()[3].resize((sw, sh), Image.Resampling.BILINEAR)
    apx = alpha_small.load()

    visited = bytearray(sw * sh)
    boxes = []
    min_pixels = max(12, int(sw * sh * min_area_ratio))

    for y in range(sh):
        for x in range(sw):
            idx = y * sw + x
            if visited[idx] or apx[x, y] < 24:
                continue
            visited[idx] = 1
            q = deque([(x, y)])
            minx = maxx = x
            miny = maxy = y
            count = 0
            while q:
                cx, cy = q.popleft()
                count += 1
                if cx < minx:
                    minx = cx
                if cx > maxx:
                    maxx = cx
                if cy < miny:
                    miny = cy
                if cy > maxy:
                    maxy = cy
                for dy in (-2, -1, 0, 1, 2):
                    for dx in (-2, -1, 0, 1, 2):
                        nx, ny = cx + dx, cy + dy
                        if 0 <= nx < sw and 0 <= ny < sh:
                            nidx = ny * sw + nx
                            if not visited[nidx] and apx[nx, ny] >= 24:
                                visited[nidx] = 1
                                q.append((nx, ny))
            if count >= min_pixels:
                boxes.append((
                    max(0, minx * scale),
                    max(0, miny * scale),
                    min(w, (maxx + 1) * scale),
                    min(h, (maxy + 1) * scale),
                ))

    boxes.sort(key=lambda b: b[0])
    return boxes


def fit_centered(sprite: Image.Image, target_w: int, target_h: int, margin_ratio: float = 0.06) -> Image.Image:
    bbox = sprite.getbbox()
    if bbox:
        sprite = sprite.crop(bbox)
    sw, sh = sprite.size
    avail_w = max(1, int(target_w * (1 - margin_ratio * 2)))
    avail_h = max(1, int(target_h * (1 - margin_ratio * 2)))
    ratio = min(avail_w / sw, avail_h / sh)
    nw = max(1, round(sw * ratio))
    nh = max(1, round(sh * ratio))
    resized = sprite.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    canvas.paste(resized, ((target_w - nw) // 2, (target_h - nh) // 2), resized)
    return canvas


def derive_bank_max(src_png: str, dst_png: str, tilt_deg: float, width_scale: float = 0.84) -> None:
    im = Image.open(src_png).convert("RGBA")
    tw, th = im.size
    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    sw, sh = im.size
    foreshortened = im.resize((max(1, round(sw * width_scale)), sh), Image.Resampling.LANCZOS)
    tilted = foreshortened.rotate(tilt_deg, resample=Image.Resampling.BICUBIC, expand=True)
    fitted = fit_centered(tilted, tw, th, margin_ratio=0.06)
    fitted.save(dst_png, optimize=True)
    print(f"  Derived refined {os.path.basename(dst_png)}")


def derive_uboot_submerged(src_png: str, dst_png: str) -> None:
    """Derives a deep translucent teal submerged U-Boot silhouette from the surfaced U-Boot PNG."""
    im = Image.open(src_png).convert("RGBA")
    w, h = im.size
    px = im.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            luma = (r * 0.299 + g * 0.587 + b * 0.114) / 255.0
            nr = int(18 + luma * 32)
            ng = int(52 + luma * 58)
            nb = int(78 + luma * 72)
            na = int(a * 0.58)
            px[x, y] = (nr, ng, nb, na)
    im.save(dst_png, optimize=True)
    print(f"  Derived submerged {os.path.basename(dst_png)}")


def slice_sheet(sheet_path: str, specs: list[tuple[str, int, int]], out_dir: str) -> list[str]:
    print(f"Processing sheet: {os.path.basename(sheet_path)} -> {len(specs)} sprites")
    img = Image.open(sheet_path)
    rgba = remove_white_bg_floodfill(img)
    boxes = find_sprite_bboxes(rgba)
    print(f"  Found {len(boxes)} connected components: {boxes}")
    if len(boxes) != len(specs):
        print(f"  WARNING: expected {len(specs)} sprites, found {len(boxes)}!", file=sys.stderr)
        if len(boxes) > len(specs):
            boxes.sort(key=lambda b: (b[2] - b[0]) * (b[3] - b[1]), reverse=True)
            boxes = boxes[: len(specs)]
            boxes.sort(key=lambda b: b[0])

    saved = []
    for (key, tw, th), box in zip(specs, boxes):
        crop = rgba.crop(box)
        fitted = fit_centered(crop, tw, th)
        out_path = os.path.join(out_dir, f"{key}.png")
        fitted.save(out_path, optimize=True)
        print(f"  Saved {key}.png ({tw}x{th})")
        saved.append(key)
    return saved


def process_terrain(src_path: str, key: str, size: int, out_dir: str) -> str:
    img = Image.open(src_path).convert("RGB")
    resized = img.resize((size, size), Image.Resampling.LANCZOS)
    out_path = os.path.join(out_dir, f"{key}.png")
    resized.save(out_path, optimize=True)
    print(f"Saved terrain {key}.png ({size}x{size})")
    return key


def update_manifest(manifest_path: str, new_keys: list[str]) -> None:
    with open(manifest_path, "r", encoding="utf-8") as f:
        data = json.load(f)
    existing = list(data.get("overrides", []))
    for k in new_keys:
        if k not in existing:
            existing.append(k)
    data["overrides"] = existing
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)
        f.write("\n")
    print(f"Updated manifest.json with {len(existing)} overrides.")


if __name__ == "__main__":
    artifact_dir = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/47800d3d-e246-4de9-91c1-f6a1f0fe73e3"
    out_dir = "public/assets/sprites"
    os.makedirs(out_dir, exist_ok=True)

    added: list[str] = []

    # Batch 1: Player 5 frames + 4 Air Enemies + Stage 1 Wetland
    added += slice_sheet(
        os.path.join(artifact_dir, "sheet_player_5bank_1796807591499.jpg"),
        [
            ("player_bank_l2", 256, 256),
            ("player_bank_l1", 256, 256),
            ("player_level", 256, 256),
            ("player_bank_r1", 256, 256),
            ("player_bank_r2", 256, 256),
        ],
        out_dir,
    )
    derive_bank_max(os.path.join(out_dir, "player_bank_l1.png"), os.path.join(out_dir, "player_bank_l2.png"), tilt_deg=7.0, width_scale=0.84)
    derive_bank_max(os.path.join(out_dir, "player_bank_r1.png"), os.path.join(out_dir, "player_bank_r2.png"), tilt_deg=-7.0, width_scale=0.84)

    added += slice_sheet(
        os.path.join(artifact_dir, "sheet_enemies_air_1796807580797.jpg"),
        [
            ("enemy_fokker", 192, 192),
            ("enemy_albatros", 224, 224),
            ("enemy_supply", 256, 240),
            ("enemy_balloon", 192, 192),
        ],
        out_dir,
    )

    # Batch 2A: Ground & Naval Enemies + derived submerged U-Boot
    added += slice_sheet(
        os.path.join(artifact_dir, "sheet_enemies_sea_land_1796813044930.jpg"),
        [
            ("enemy_flak_base", 224, 224),
            ("enemy_flak_turret", 160, 160),
            ("enemy_destroyer", 192, 288),
            ("enemy_uboot", 160, 288),
            ("enemy_train_car", 192, 240),
        ],
        out_dir,
    )
    derive_uboot_submerged(os.path.join(out_dir, "enemy_uboot.png"), os.path.join(out_dir, "enemy_uboot_sub.png"))
    added.append("enemy_uboot_sub")

    # Batch 2B: Boss Hull + Modular Part + Wreckage
    added += slice_sheet(
        os.path.join(artifact_dir, "sheet_boss_parts_1796813048958.jpg"),
        [
            ("boss_hull", 760, 360),
            ("boss_part", 176, 176),
            ("boss_part_wreck", 176, 176),
        ],
        out_dir,
    )

    # Batch 2C: Star + Rescue Pilot + 3 Power-Up Emblems
    added += slice_sheet(
        os.path.join(artifact_dir, "sheet_pickups_misc_1796813052697.jpg"),
        [
            ("star", 96, 96),
            ("rescue_pilot", 144, 152),
            ("powerup_overdrive", 128, 128),
            ("powerup_repair", 128, 128),
            ("powerup_wingman", 128, 128),
        ],
        out_dir,
    )

    # Batch 2D: Bomb Crater + Studio Ghibli Cloud
    added += slice_sheet(
        os.path.join(artifact_dir, "sheet_crater_cloud_1796813045957.jpg"),
        [
            ("crater", 192, 192),
            ("cloud", 384, 256),
        ],
        out_dir,
    )

    # Terrains (6 of 8 generated; Volcano & Ruhr Night await 3h image quota refresh)
    terrains = [
        ("terrain_wetland_hd_1796807569454.jpg", "terrain_wetland"),
        ("terrain_ocean_hd_1796813088607.jpg", "terrain_ocean"),
        ("terrain_city_marne_hd_1796813092675.jpg", "terrain_city_marne"),
        ("terrain_jungle_hd_1796813118429.jpg", "terrain_jungle"),
        ("terrain_desert_hd_1796813090667.jpg", "terrain_desert"),
        ("terrain_city_london_hd_1796813154139.jpg", "terrain_city_london"),
    ]
    for fname, key in terrains:
        added.append(process_terrain(os.path.join(artifact_dir, fname), key, 512, out_dir))

    update_manifest("public/assets/manifest.json", added)
