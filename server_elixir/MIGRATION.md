# Migrasi backend anticeil-chat: Node.js → Elixir

Backend Node.js asli tetap disimpan sebagai referensi di `server/` dan di branch
`backup/nodejs-backend` (tag `nodejs-backend-final`) pada repo anticeil-chat.

Project Elixir ada di `server_elixir/` (Phoenix + Ecto/Postgrex).

## Status per fitur

| Fitur Node (`server/src/features/...`) | Status Elixir | Modul / Controller |
| --- | --- | --- |
| core config/env | ✅ selesai | `AnticeilChatApi.Config.Env` |
| core db pool/query | ✅ selesai | `AnticeilChatApi.Repo`, `Core.Db` |
| core auth/JWT/principal | ✅ selesai | `Core.Jwt`, `Core.Principal`, `Plugs.Auth` |
| core kv store | ✅ selesai | `Core.Kv` |
| core SSRF guard | ✅ selesai | `Core.Net` |
| auth | ✅ selesai | `Features.Auth.Service`, `AuthController` |
| users (profile/identity/security) | ✅ selesai | `UsersController`, `Identity.*`, `Profile.Data` |
| chat (translation) | ✅ selesai | `Features.Chat.Translation.*`, `TranslationController` |
| community (boost ledger, moderation permission, channel access, audit log) | 🚧 sebagian | `Features.Community.Boost.*`, `Features.Community.Moderation.*`, `Features.Community.Audit` |
| community (account standing, authorized apps, pause invites, domain verify, member profile) | 🚧 sebagian | `CommunityAccountController`, `CommunityInvitesController` |
| community (poll vote, message report, report moderation) | 🚧 sebagian | `CommunityMessagesController` |
| community (message edit + automod) | 🚧 sebagian | `Features.Community.Automod`, `CommunityMessagesController` |
| community (threads, stage, kanban, notes, nickname, member prune) | 🚧 sebagian | `CommunityChannelsController` |
| community (colony webhooks: list/create/update/regenerate/delete) | 🚧 sebagian | `Features.Community.Webhooks` |
| community (AI credits, Atlas chat, Atlas workspace) | 🚧 sebagian | `Features.Community.AiCredits`, `CommunityAiController` |
| community (followed channels + crosspost) | 🚧 sebagian | `Features.Community.{Follows,Crosspost,Runtime}`, `CommunityFollowsController` |
| community (notifications preferences + dispatch) | 🚧 sebagian | `Features.Community.Notifications.*` |
| community (slash commands, soundboard, shop gifts, enterprise inquiry) | 🚧 sebagian | `CommunityCommandsController`, `CommunityGiftController` |
| community (shop catalog admin, games, activity, widget, activity feed, delete notifications) | 🚧 sebagian | `CommunityShopGamesController`, `CommunityWidgetController` |
| community engine realtime (~774KB JS, 56 chunk) | 🚧 selesai, 56/56 chunk diport (chunk-001: call activity; chunk-002: extended schema; chunk-003: engine state, presence, invite codes, boost sync; chunk-004: hub summary, engagement settings, invite target, system channel; chunk-005: core schema, KV hydration, colony system messages; chunk-006: extended schema alter + social/thread tables; chunk-007: migrations, bootstrap, channel formatter; chunk-008: channel list/create, user-limit clamp; chunk-009: channel update, permission read/write; chunk-010: thread create/list/messages, permission delete; chunk-011: channel delete, message history with hides/dm clears/ios age gate; chunk-012: send message with DM policy, message requests, automod, notifications, crosspost; chunk-013: delete message (everyone/me) and clear DM history; chunk-014: reactions, pins; chunk-015: gift claim, notification preferences, hub emojis/stickers; chunk-016: emoji/sticker update+delete, hub soundboard; chunk-017: sound delete/play, GIF search, channel reads; chunk-018: unread counts, platform members; chunk-019: bot webhook ingest, channel auto-create; chunk-020: equivalent ids, accepted friends, member display name, audit action, hub listing; chunk-021: discover colonies, colony templates; chunk-022: create hub, use template; chunk-023: update hub with boost/royal gating, diff audit; chunk-024: onboarding, safety settings, automod simulator, incidents, server tag, system message test; chunk-025: hub access settings, join applications; chunk-026: colony app install/uninstall; chunk-027: app permission update, hub delete, colony members); chunk-028: join colony with invite/ban/raid/captcha; chunk-029: leave/boost hub, member role, kick, admin reset; chunk-030: roles CRUD; chunk-031: invite resolve/list/create/revoke/regenerate; chunk-032: bans, timeouts, audit log query, colony stats; chunk-033: insights analytics, webhook docs, profile widgets; chunk-034: user search, friends list, friend requests; chunk-035: send/accept friend request, DM note delivery; chunk-036: ignore/delete friend, pinned friends, chat preferences and lists, mutual colonies; chunk-037: blocked users, server invitations; chunk-038: accept/reject server invitation, message requests; chunk-039: notifications, message request moderation, calendar events; chunk-040: calendar update/delete, assignments, call logs; chunk-041: YouTube search and cache, creator channel normalize/verify, connector create, creator integration store/save/announce/disconnect/sync (role assignment, emotes, grace period); chunk-042: shop catalog; chunk-043: shop purchases, inventory, wishlist, top-up; chunk-044: equip cosmetics, colony categories, community app admin; chunk-045: activity catalog, OG page; chunk-046: activity update/delete, AI sessions, quests admin; chunk-047: quest progress/claim; chunk-048: engine HTTP route registry and generic dispatcher; all 184 registered routes have Elixir handlers; chunk-049: second route block (colonies/hubs/apps/shop/quests/calendar/etc), TOTP 2FA helpers, device sessions; chunk-051: direct-prefix route block wired (categories/apps/chat prefs/AI sessions/SSO/activities/quests/sessions/2FA/connectors/OG page); chunk-050: 2FA setup/enable/disable/backup-codes, session revoke, connector create (github/twitch/youtube); chunk-051: profile persistence (db + kv), normalized profile payload, public connections sanitizer (direct-prefix route wiring pending); chunk-052: privacy-aware profile payload, profile get/update routes, connector listing; chunk-053: default user settings, deep merge, voice/video normalization, settings payload; chunk-054: settings update, presence get/update, personal data export; chunk-055: display name styles, calendar message scheduler, settings/presence route block; chunk-056: socket call engine (join/leave, signal relay, media toggle, presence, stage events, ack) | `Features.Community.Engine.{CallActivities,Schema,State,Hubs,Invites,KvParity,SystemMessages,Channels,Migrations,Bootstrap,Threads,Messages,MessageCreate,MessageDelete,ReactionsPins,GiftClaim,EmojisStickers,ChannelReads,Unread,Members,BotWebhook,Users,Friends,DiscoverTemplates,HubCreate,HubUpdate,HubSettings,HubAccess,ColonyApps,HubDelete,ColonyMembers,RouteRegistry}`, `Features.Community.{Gifs,Activities,Shop,CreatorIntegration}`, `Features.Community.Engine.{AiSessions,Quests,HubCreate,HubUpdate,HubSettings,HubAccess,ShopAdmin}`, `Features.Users.ProfileStore` |
| billing (plans, tables, dew, subscriptions, credits, payment methods, transactions, checkout, fulfillment, Mayar/Midtrans, gifts) | ✅ selesai | `Features.Billing.*`, `BillingController`, `BillingGatewayController`, `GiftsController` |
| badges | ✅ selesai | `Features.Badges.*`, `BadgesController` |
| users (privacy/permissions settings) | 🚧 sebagian | `Features.Users.Permissions.*` |
| connectors | ✅ selesai | `Features.Connectors.Github`, `ConnectorsController` |
| overlay | ✅ selesai | `Features.Overlay.Repository`, `OverlayController` |
| copilot (state, wallet, entitlement, sessions, AI turns, voices, topup, CV parser) | ✅ selesai | `Features.Copilot.*`, `CopilotController` |
| copilot websocket | ? selesai | `Features.Copilot.Websocket`, `CopilotWebsocketController` |
| family | ✅ selesai | `Features.Family.*`, `FamilyController` |
| media (upload/retention) | ✅ selesai | `Features.Media.*`, `MediaController` |
| voice (atlas voice, STT/TTS/dub/interview, LiveKit token) | ✅ selesai | `Features.Voice.*`, `VoiceController` |
| socket.io realtime (Engine.IO v4 polling + websocket, auth rooms, room broadcast) | ✅ selesai | `Realtime.*`, `SocketIOController` |

## Menjalankan

```powershell
cd server_elixir
mix deps.get
mix compile
$env:DATABASE_URL='postgresql://user:pass@127.0.0.1:5432/anticeil_chat_migration_test'
mix test
```

Test integrasi otomatis dilewati bila `DATABASE_URL` tidak di-set.

Catatan: engine schema membuat VIEW `anticeil_colonies`, `anticeil_colony_*` di atas tabel
`anticeil_community_*`, sehingga `DROP TABLE` di setup test harus memakai `CASCADE`.

## Catatan Windows (dev)

`bcrypt_elixir` butuh compiler C. Di mesin ini dipakai Strawberry gcc + mingw32-make:

```powershell
$env:MAKE='mingw32-make'; $env:CC='gcc'
mix deps.compile bcrypt_elixir --force
```

NIF hasil build Windows harus bernama `bcrypt_nif.dll` di
`_build/<env>/lib/bcrypt_elixir/priv/` (Erlang di Windows me-load `.dll`).
Di Linux/Docker build standar `make` menghasilkan `.so` dan tidak butuh langkah ini.













