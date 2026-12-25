# Shop Video Spec

Animasi promo shop yang deklaratif: **Atlas (atau manusia) hanya menulis spec JSON**, renderer-nya kode tetap yang sudah di-review. Tidak ada eksekusi kode arbitrer.

```
spec.json --+--> render.py render  --> MP4 / WebP / APNG / poster PNG
            +--> render.py preview --> preview.html (canvas, bisa dibuka di browser)
```

## Pemakaian

```bash
cd anticeil-chat/tools/shop-video-python

python render.py preview specs/promo_capybara.json
python render.py render specs/promo_capybara.json
python render.py render specs/promo_capybara.json --formats mp4,webp,apng,poster --out out
```

Hasil default: `out/<name>.mp4` dan `out/<name>.png` (poster). `webp`/`apng` dikumpulkan dulu di memori, jadi pakai hanya kalau perlu.

Butuh Python 3, Pillow, NumPy, dan ffmpeg di PATH.

## Schema spec

```jsonc
{
  "version": 1,
  "name": "promo-capybara-bundle",     // dipakai untuk nama file output
  "size": [1080, 1920],                 // resolusi canvas (default 1080x1920, 9:16)
  "fps": 30,
  "duration": 8,                       // detik; boleh dihilangkan -> dari scene terakhir
  "font": "path/ke/font.ttf",           // opsional; default font sistem
  "background": {                      // solid | gradient | image
    "type": "gradient",
    "colors": ["#0b1220", "#1d2d4f"],
    "angle": 90                        // derajat; 0 = kiri->kanan, 90 = atas->bawah
  },
  "layers": [],                        // layer global, aktif sepanjang durasi (opsional)
  "scenes": [
    {
      "start": 0, "end": 2.6,
      "layers": [ /* layer di dalam scene */ ]
    }
  ]
}
```

Layer (`type`):

| type | field |
| --- | --- |
| `image` | `src` (relatif ke root repo), `w` (fraksi lebar canvas), `x`, `y` |
| `text` | `text` (boleh `\n`), `size` (fraksi lebar canvas), `color`, `weight` (`regular`/`bold`), `align` (`left`/`center`/`right`), `line_height` |
| `badge` | `text`, `size`, `bg`, `color`, `border` (opsional) |

Semua layer: `x`, `y` = pusat layer dalam fraksi canvas (0..1), `opacity`, `float: true` (gerak naik-turun halus), serta animasi masuk/keluar:

```jsonc
"in":  { "preset": "slide_up", "dur": 0.45, "delay": 0.2 },
"out": { "preset": "fade", "dur": 0.25 }
```

Preset: `fade`, `slide_up`, `slide_down`, `slide_left`, `slide_right`, `pop`, `zoom_in`, `zoom_out`.
`delay` dihitung dari awal scene untuk `in`, dari akhir scene untuk `out`.

## Peran Atlas

Atlas hanya menghasilkan/mengubah spec JSON (mis. saat user bilang "bikin promo capybara 30% off"). Renderer dan aset tetap milik aplikasi, sehingga output deterministik dan tidak ada kode user yang dieksekusi di server. Render final bisa dijadikan job (queue) dengan output MP4 ke storage.
