from PIL import Image
import os

OUT = os.path.join(os.path.dirname(__file__))
A = r"C:\Users\ACER\.dsh\attachments\v1\objects\ab\ab481ce34409f0b926dc253dc6abd6ed1d6f9a516a33920e65cefd56a062c2ca"
B = r"C:\Users\ACER\.dsh\attachments\v1\objects\f7\f77eedaab9159f9f4897aff35222b1e5483a4e74d7ecb6a8a796171d40317aa4"

jobs = [
    (A, (110, 20, 330, 230), "crop_idle_left.png"),
    (B, (140, 20, 380, 240), "crop_hover_left.png"),
]

for path, box, name in jobs:
    im = Image.open(path).convert("RGBA")
    print(name, "source", im.size, "box", box)
    crop = im.crop(box)
    crop = crop.resize((crop.width * 5, crop.height * 5), Image.LANCZOS)
    dst = os.path.join(OUT, name)
    crop.save(dst)
    print("wrote", dst, crop.size)
