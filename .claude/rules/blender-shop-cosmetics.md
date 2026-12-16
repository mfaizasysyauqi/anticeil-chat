When creating or updating Blender Shop cosmetics in `anticeil-chat` (`public/shop/blender/`), you MUST follow the Discord-aligned global standard in `public/shop/blender/README.md`:
1. **Durations & Loop Counts (Smooth 20 fps — never stretch 18f into slow-motion)**:
   - `avatar_decoration`: `2-5s` (`52 frames @ 50ms/frame` = `2.60s`), `loop=0`; plays continuously on open profile/preview and on hover in member list/chat.
   - `profile_effect`: `3-6s` (`64 frames @ 50ms/frame` = `3.20s`), `loop=1`; plays once on profile open (`always-once`) with smooth fade-in/fade-out and **strict zero-trace** (frame 0 and final frame 100% transparent).
   - `nameplate`: `2-4s` (`52 frames @ 50ms/frame` = `2.60s`), `loop=0`; plays smoothly on hover (`on-active`). **MUST be borderless** (`outline=0.0`, no outer frame/border).
   - `profile_frame`: `3-6s` (`64 frames @ 50ms/frame` = `3.20s`), `loop=0`; ambient loop while profile card/modal is open (`loop`), `on-active` in shop grid. Protruding top/corner elements must not clip or cover the display name.
   - `bundle`: `2-5s` (`52 frames @ 50ms/frame` = `2.60s`), `loop=0`; must reuse `ShopBundlePreviewCard` via `SHOP_BUNDLE_CHILDREN` (never duplicate hardcoded bundle card layouts).
2. **APNG/WebP Export Safety (NEVER use `disposal=2`)**:
   - In Pillow APNG export (`save_all=True`), **NEVER** pass `disposal=2`. Always pass **`disposal=0, blend=0`** so Pillow writes full-canvas frames instead of delta-cropping and erasing static parts (such as nameplate plates or frame rails).
   - After exporting, verify across all `.apng` and `.webp` files that mid-frame bounding boxes are not delta-cropped (`0 BROKEN`).
3. **Cache-Busting & Registration**:
   - Always bump `COSMETIC_ASSET_VERSION` in `src/shared/contracts/profile/profile-constants.ts` and `@cosmetic_asset_version` in `server_elixir/lib/anticeil/features/billing/data/shop.ex` identically (`CatalogData.seed_key/0` automatically tracks `@cosmetic_asset_version`).
   - Verify rendered PNGs visually with `read_file` before committing.
