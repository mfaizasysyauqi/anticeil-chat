from PIL import Image, ImageChops
import os

BASE = r"D:\portofolio\anticeil\anticeil-chat\public\shop\blender"

IDS = [
    # frames
    "cozy_cat_frame", "gilded_botanical_frame",
    # avatar decorations
    "sleepy_kitty", "stellar_monocle", "froggy_lily", "cherry_breeze",
    # nameplates
    "midnight_cat_walk", "koi_serenity", "cyber_hud_strip",
    # effects
    "starlight_curtain", "golden_petals_fx",
]


def diff_ratio(a, b):
    d = ImageChops.difference(a, b).convert("L")
    hist = d.histogram()
    n = sum(hist[3:])
    return 100.0 * n / (a.width * a.height)


def load_frames(path):
    im = Image.open(path)
    frames = []
    n = getattr(im, "n_frames", 1)
    for idx in (0, n - 1):
        im.seek(idx)
        frames.append(im.convert("RGBA"))
    return frames, n


print(f"{'id':26} {'frames':>6}  {'png vs f0':>10}  {'png vs last':>11}")
for ident in IDS:
    png_path = os.path.join(BASE, ident + ".png")
    apng_path = os.path.join(BASE, ident + ".apng")
    if not (os.path.exists(png_path) and os.path.exists(apng_path)):
        print(f"{ident:26} missing asset")
        continue
    png = Image.open(png_path).convert("RGBA")
    frames, n = load_frames(apng_path)
    if frames[0].size != png.size:
        print(f"{ident:26} size mismatch png={png.size} apng={frames[0].size}")
        continue
    f0 = diff_ratio(png, frames[0])
    fl = diff_ratio(png, frames[-1])
    print(f"{ident:26} {n:>6}  {f0:>9.2f}%  {fl:>10.2f}%")
