# Shop cosmetic asset generators

Procedural cosmetics for the Anticeil shop, drawn with Pillow and NumPy.

## Generate

```bash
python tools/shop-assets-python/generate_capybara.py
python tools/shop-assets-python/generate_plague_doctor.py
```

Optionally pass asset ids to regenerate only some of them:

```bash
python tools/shop-assets-python/generate_capybara.py capybara_pool_frame capybara_splash_fx
```

## Capybara Onsen outputs (`public/shop/blender/`)

| Asset | Category | Canvas | Frames |
| --- | --- | --- | --- |
| `capybara_ear_deco` | Avatar Decoration | 320×320 | 64 loop |
| `capybara_pool_frame` | Profile Frame | 300×420 | 64 loop |
| `capybara_river_plate` | Nameplate | 480×96 | 24 loop |
| `capybara_splash_fx` | Profile Effect | 300×420 | 48 once, zero-trace |
| `capybara_bundle` | Bundle | 320×320 | 32 loop |

Each asset is exported as `.apng` (20 fps, `disposal=0`, `blend=0`), `.webp` and `.png`.
The effect's static PNG is intentionally empty; its first and last APNG frames are fully transparent.

## Plague Doctor outputs (`public/shop/blender/`)

| Asset | Category | Canvas | Frames |
| --- | --- | --- | --- |
| `plague_mask_deco` | Avatar Decoration | 320×320 | 64 loop |
| `plague_ward_frame` | Profile Frame | 300×420 | 64 loop |
| `plague_miasma_plate` | Nameplate | 480×96 | 24 loop |
| `plague_miasma_fx` | Profile Effect | 300×420 | 48 once, zero-trace |
| `plague_doctor_bundle` | Bundle | 320×320 | 32 loop |

## Medic outputs (`public/shop/blender/`)

| Asset | Category | Canvas | Frames |
| --- | --- | --- | --- |
| `medic_mask_deco` | Avatar Decoration | 320×320 | 64 loop |
| `medic_cross_frame` | Profile Frame | 300×420 | 64 loop |
| `medic_pulse_plate` | Nameplate | 480×96 | 24 loop |
| `medic_heal_fx` | Profile Effect | 300×420 | 48 once, zero-trace |
| `medic_rescue_bundle` | Bundle | 320×320 | 32 loop |

## Effect remakes (`public/shop/blender/`)

```bash
python tools/shop-assets-python/generate_effects.py
```

| Asset | Product label | Canvas | Frames |
| --- | --- | --- | --- |
| `spring_petal_fx` | Petal Breeze | 300×420 | 48 once, zero-trace |
| `skeleton_soul_fx` | Soul Wisp | 300×420 | 48 once, zero-trace |
| `summer_sunburst_fx` | Sunburst Splash | 300×420 | 48 once, zero-trace |

## Register a new asset

Follow `public/shop/blender/README.md` section 4: media and option maps in
`src/shared/contracts/profile/profile-constants.ts`, bundle children in
`src/shared/contracts/shop/shop-constants.ts`, builtin ids and bundle children in
`server_elixir/lib/anticeil/features/billing/data/shop.ex`, descriptions in
`server_elixir/lib/anticeil/features/community/domain/shop/catalog/anticeil_originals.ex`,
and bump the cosmetic asset version identically on both sides.
