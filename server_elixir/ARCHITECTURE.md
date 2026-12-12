# Anticeil Elixir Backend - Architecture Migration Map (Step 1)

Status: Langkah 1 & 2 selesai; Langkah 3 (migrasi per fitur) berjalan.

Riwayat eksekusi:
- Langkah 1: peta migrasi (commit 52f2c91cc4)
- Langkah 2: fondasi `lib/anticeil/core/` + `lib/anticeil/shared/utils/`,
  namespace `Anticeil` / `AnticeilWeb`, plug, error handler, telemetry
  (commit f90a13561c, eeb02a5fa9, 76e7c6a141; full suite 267 passed)
- Refactor SRP yang sudah selesai: `shop` (7 modul) dan `channels` (8 modul)
- Langkah 3 pilot: fitur `overlay` dimigrasikan penuh ke
  `features/overlay/{domain/entities, domain/repositories, domain/usecases,
  data/models, data/repositories, presentation/controllers+validators+routes}`
  dengan entity murni, `@callback` behaviour, usecase `with`, Ecto schema +
  `to_entity/1`, validator changeset schemaless, dan controller tipis.
- Audit otomatis line-count: `mix check.line_limit` (laporan) atau
  `mix check.line_limit --strict` (gagal bila ada file > 500 baris).
  Saat ini masih ada 10 file > 500 baris yang akan dipecah bertahap.

## 1. Kondisi saat ini (audit)

- 230 file Elixir, 12 fitur: `auth, badges, billing, chat, community, connectors,
  copilot, family, media, overlay, users, voice`
- Test suite: 267 passed (266 tests + 1 doctest)
- 10 file masih di atas 500 baris (target: 0):

```
883  features/community/engine/route_registry.ex
837  features/community/creator_integration.ex
747  web/controllers/billing_gateway_controller.ex
691  web/router.ex
681  features/community/engine/emojis_stickers.ex
677  features/badges/definitions.ex
646  features/auth/service.ex
580  web/controllers/billing_controller.ex
550  features/community/engine/hub_update.ex
516  web/controllers/voice_controller.ex
```

Sudah dipecah turn sebelumnya: `shop.ex` (7 modul) dan `channels.ex` (7 modul).

## 2. Target struktur

```
lib/anticeil/
  core/                    # framework-level, bukan domain
    repo.ex                # Ecto.Repo
    config/                # env
    plugs/                 # auth, rate limit
    error_handler.ex
    telemetry.ex
  shared/                  # lintas fitur, murni
    pagination.ex
    changeset_helpers.ex
    response_helpers.ex
    utils/                 # json, time, ids, hash, multipart, net
  features/
    [fitur]/
      domain/
        entities/          # defstruct + @type, pure
        repositories/      # @callback behaviours
        usecases/          # 1 file = 1 aksi, with/pattern matching
      data/
        models/            # Ecto.Schema + to_entity/1
        repositories/      # implementasi @behaviour, akses Ecto.Repo
      runtime/             # GenServer/Supervisor/Presence (stateful & realtime)
      presentation/
        controllers/       # Phoenix controller/channel tipis
        validators/        # schemaless Ecto.Changeset
        routes/            # scope/route fitur
```

Aturan dependency: `presentation -> domain`, `data -> domain`, `runtime -> domain`.
`domain` tidak boleh memanggil Ecto.Repo, Phoenix, Plug, atau GenServer.

## 3. Pemetaan fitur

Frontend `src/features/*` -> backend `features/*` -> modul Elixir saat ini:

| Frontend | Backend | Modul saat ini (contoh) | Target layer |
| --- | --- | --- | --- |
| auth, login, signup | auth | `Auth.Service`, `AuthController` | domain/usecases, presentation/controllers |
| users, profile, settings, sessions, 2FA | users | `Identity.*`, `Permissions.*`, `ProfileStore`, `ProfilePayload`, `SettingsPayload`, `TwoFactor`, `DataExport` | domain/entities+usecases, data/repositories, presentation |
| community (colony, channel, role, invite, moderation, call, shop, quest, activity) | community | `Engine.*` (56 chunk), `Moderation.*`, `Boost.*`, `Notifications.*`, `Webhooks`, `Follows`, `Crosspost`, `Shop*`, `Activities`, `CreatorIntegration`, `Audit`, `Gifs` | domain/usecases, data/repositories, runtime (automod cache, call rooms, scheduler, state) |
| billing, shop checkout, gifts | billing | `Plans`, `Tables`, `Dew`, `State`, `Gateway`, `Mayar`, `Checkout`, `Fulfillment`, `Shop`, `Transactions` | domain/usecases (pricing), data/repositories (payment), presentation |
| badges | badges | `Definitions`, `Evaluators`, `Sources`, `Summary`, `Preferences`, `Utils` | domain/entities+evaluators, data/sources |
| chat, translation | chat | `Translation.*` | domain/usecases, data |
| connectors (GitHub) | connectors | `Github` | domain/usecases, data |
| copilot | copilot | `Ai.*`, `Db`, `Entitlement`, `Wallet`, `Trials`, `CvParser`, `Websocket` | domain/usecases, data, runtime (websocket), presentation |
| family | family | `Types`, `Utils`, `Profile`, `Links`, `ScreenTime`, `Safeguards`, `State`, `Connections`, `Reports.*`, `Digest` | domain/entities+usecases, data/repositories |
| media, upload | media | `Storage`, `Retention.*` | domain/usecases, data/storage, runtime (scheduler) |
| overlay | overlay | `Repository` | data/repositories, presentation |
| voice, calls, livekit | voice | `Ai.*`, `Data`, `Livekit`, `Usecases` | domain/usecases, data, runtime (livekit token) |

## 4. Rencana eksekusi bertahap

1. **Fondasi** - buat `lib/anticeil/core/` dan `lib/anticeil/shared/`, pindahkan
   modul core (`Env`, `Db`, `Kv`, `Jwt`, `Principal`, `Time`, `Json`, `Hash`,
   `Ids`, `Net`, `Multipart`) + plugs dan error handler. Namespace root diganti
   dari `AnticeilChatApi` ke `Anticeil` secara mekanis, test tetap hijau.
2. **Satu fitur per satu waktu** - mulai dari fitur kecil (`overlay`,
   `connectors`, `chat`) sebagai pilot pola `domain -> data -> runtime ->
   presentation`, lalu fitur besar (`users`, `billing`, `family`, `voice`,
   `copilot`, `community`).
3. **Runtime stateful** - pindahkan GenServer engine (`State`, `CallRooms`,
   `CallActivities`, `Scheduler`, `Automox caches`) ke `features/[x]/runtime/`.
4. **Pemecahan file > 500 baris** - dikerjakan bersamaan saat fitur terkait
   dipindah (lihat daftar di bagian 1).
5. **Verifikasi** - setiap langkah: `mix compile --warnings-as-errors`,
   `mix format --check-formatted`, `mix test` full suite, dan audit line count
   otomatis (script) yang gagal jika ada `.ex/.exs` > 500 baris.

## 5. Risiko & mitigasi

- **Rename namespace besar** -> dilakukan mekanis dengan script + full test
  setelah setiap batch.
- **API parity** -> route registry dan kontrak JSON tidak diubah; hanya lokasi
  modul yang berubah, facade dipertahankan bila perlu.
- **Regresi lintas test** -> suite dijalankan penuh setiap batch; tabel test
  bersama selalu dibuat ulang dengan skema lengkap.
