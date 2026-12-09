from PIL import Image, ImageChops
import os

BASE = r"D:\portofolio\anticeil\anticeil-chat\public\shop\blender"

def frame0(path):
    im = Image.open(path)
    im.seek(0)
    return im.convert("RGBA")

for ident in ["cozy_cat_frame", "gilded_botanical_frame"]:
    png = frame0(os.path.join(BASE, ident + ".png"))
    apng = frame0(os.path.join(BASE, ident + ".apng"))
    webp = frame0(os.path.join(BASE, ident + ".webp"))
    for label, other in (("apng", apng), ("webp", webp)):
        diff = ImageChops.difference(png, other)
        bbox = diff.getbbox()
        hist = diff.convert("L").histogram()
        n_diff = sum(hist[3:])
        total = png.width * png.height
        print(f"{ident} png-vs-{label}: differing_pixels>{2:}={n_diff}/{total} ({100.0*n_diff/total:.2f}%) bbox={bbox}")
