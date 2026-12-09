from PIL import Image
import os

BASE = r"D:\portofolio\anticeil\anticeil-chat\public\shop\blender"
OUT = os.path.dirname(__file__)

def corner_report(path, label):
    im = Image.open(path)
    n = getattr(im, "n_frames", 1)
    im0 = im.convert("RGBA")
    a = im0.getchannel("A")
    bbox = a.getbbox()
    w, h = im0.size
    # radius estimate: how far down the left edge before the first opaque pixel appears
    radius = None
    for y in range(h):
        row_has = any(a.getpixel((x, y)) > 8 for x in range(0, min(80, w)))
        if row_has:
            radius = y
            break
    print(f"{label}: size={im.size} frames={n} alpha_bbox={bbox} first_opaque_y(left 80px)={radius}")
    return im0

assets = ["cozy_cat_frame.png", "cozy_cat_frame.webp", "cozy_cat_frame.apng"]
for name in assets:
    p = os.path.join(BASE, name)
    im0 = corner_report(p, name)
    top = im0.crop((0, 0, 160, 160)).resize((640, 640), Image.NEAREST)
    dst = os.path.join(OUT, "corner_" + name.replace(".", "_") + ".png")
    top.save(dst)
    print("wrote", dst)

# second frame of the APNG/WebP, in case frames differ
for name in ["cozy_cat_frame.apng", "cozy_cat_frame.webp"]:
    p = os.path.join(BASE, name)
    im = Image.open(p)
    if getattr(im, "n_frames", 1) > 1:
        im.seek(1)
        im.convert("RGBA").crop((0, 0, 160, 160)).resize((640, 640), Image.NEAREST).save(
            os.path.join(OUT, "corner_frame2_" + name.replace(".", "_") + ".png")
        )
        print("wrote frame2 for", name)
