# Blender Shop Cosmetics Rules

When generating or updating digital cosmetic products for the Anticeil Shop (`public/shop/blender/`), always follow these rules:

1. **Profile Effect (`profile_effect`) — Zero Lingering Trace**:
   - A `profile_effect` **MUST leave zero trace** once its play-once animation finishes, so profile text, badges, and buttons remain 100% readable without visual clutter.
   - Frame 0 (`.png` static idle) and the final frame of `.apng`/`.webp` (`loop=1`) must be completely clean/transparent (no static objects left floating over the profile card).
   - Effects animate in briefly during playback (`.apng`/`.webp`, `loop=1`) and fade/scale out completely before the final frame.

2. **Nameplate (`nameplate`) — No Outer Border / Frame**:
   - Nameplates **MUST NOT** have an outer border, rail, or ring outline around the pill edges.
   - Use a **solid, borderless rounded backdrop** (e.g., rich dark slate, cobalt, iron, or indigo matching the theme) with clean left/center space for the display name and bold 3D decorative accents on the right side (matching `midnight_cat_walk`, `sunset_torii`, `moss_terrarium`).

3. **Exact Template Dimensions & Framing**:
   - `avatar_decoration`: `320x320` (centered around avatar circle; no clipping)
   - `nameplate`: `480x96` (rounded pill proportion, fits template without overflow)
   - `profile_frame`: `300x420` (rounded corners matching profile card)
   - `profile_effect`: `300x420` (rounded corners matching profile card)

4. **Bold Geometry & Dual-Mode Contrast (Light & Dark Mode)**:
   - Use thick, beveled 3D geometry so silhouettes read clearly at card thumbnail size.
   - Pair saturated/metallic/emissive cores with a dark rim/outline (`Solidify` with `use_backface_culling = True` on the outline material) so every asset pops cleanly in both Light Mode and Dark Mode.

5. **APNG Frame Disposal — Never `BACKGROUND`**:
   - `.apng` frames are delta rectangles; they MUST use `dispose_op = NONE` (`APNG_DISPOSE_OP_NONE`) with `blend_op = SOURCE`.
   - `APNG_DISPOSE_OP_BACKGROUND` clears each frame's rectangle after it is shown, so browsers render only the currently moving region and the rest of the artwork turns transparent between frames.
