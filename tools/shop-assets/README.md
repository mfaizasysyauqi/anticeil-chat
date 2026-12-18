# Shop Assets

Remotion factory for Anticeil Shop media. One composition renders every format the shop expects:

| Output | Shop slot |
| --- | --- |
| `*.apng` | primary animated asset (`animatedUrl`) |
| `*.webp` | animated WebP (`webpUrl`) |
| `*-static.png` | static frame 0 (`staticFrameSrc`) |
| `*.webm` | promo video with alpha (`videoUrl`) |
| manifest | product metadata for the capybara bundle |

## Usage

```bash
npm install
npm run render                       # render every asset
npm run render -- capybara-pool-frame # render one asset
npm run publish                      # copy APNG/WebP/PNG into ../../public/shop/blender
npm run studio                       # open Remotion Studio
```

Builtin catalog path: `npm run publish` copies the media into `public/shop/blender`, and the items are
registered in `server_elixir` (`Anticeil.Features.Billing.Shop` + `Catalog.AnticeilOriginals`). Bump
`@cosmetic_asset_version` there to reseed the shop catalog. Custom items path: `npm run upload`.

Outputs land in `out/media`, frame sequences in `out/frames`, metadata in `out/manifest.json`.

The product list lives in `asset-config.json`, compositions in `src/compositions`, and shared capybara
SVG primitives in `src/capybara`.

## Upload to the shop

`scripts/upload-bundle.mjs` reads `out/manifest.json`, uploads every file to `/v1/community/upload`,
then creates (or updates) the shop items with the exact media slots the admin modal fills:
`animatedUrl` (APNG), `webpUrl`, `staticFrameSrc`, `videoUrl`.

```bash
npm run upload -- --dry-run   # print payloads, no network
npm run upload               # upload + create items
npm run upload -- --update   # overwrite items that already exist
```

Environment:

| Variable | Meaning |
| --- | --- |
| `ANTICEIL_API_URL` | API origin, default `http://localhost:3007` |
| `ANTICEIL_TOKEN` | admin JWT sent as `Authorization: Bearer` |
| `ANTICEIL_COOKIE` | alternative: raw session cookie |
| `ANTICEIL_CSRF` | `X-CSRF-Token` when authenticating by cookie |

The caller must be an official platform admin. Upload results (URLs + payloads) are written to
`out/upload-result.json`.

