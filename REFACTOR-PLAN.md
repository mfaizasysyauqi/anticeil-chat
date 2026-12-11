# Anticeil Chat — Feature-First Clean Architecture Refactor Plan

Scope: `anticeil-chat/src` (React) + `anticeil-chat/server/src` (Fastify/Node).
Hard rule: every first-party `.ts/.tsx/.js/.jsx/.json` file stays under 500 lines.
Baseline verified: `tsc --noEmit` exits 0 before any change.

## 1. Audit (measured)

- 601 source files, 202,685 lines.
- 116 files over 500 lines, 180 over 350 lines.
- 0 files under `domain/` today; no feature has a `domain/data/presentation` split.
- Legacy root folders: `src/chat` (33 files), `src/components` (60), `src/lib` (12), `src/services` (1), `src/providers` (1), `src/pages` (2).

### Worst offenders

| Lines | File |
| ---: | --- |
| 14,471 | `server/src/features/community/community.engine.js` |
| 6,930 | `src/core/i18n/locales/id.ts` |
| 6,929 | `src/core/i18n/locales/en.ts` |
| 2,181 | `server/src/features/community/community-extras.routes.ts` |
| 1,958 | `server/src/features/family/family.service.ts` |
| 1,726 | `server/src/features/community/integrations.service.ts` |
| 1,703 | `server/src/features/billing/billing.routes.ts` |
| 1,448 | `server/src/features/community/moderation.service.ts` |
| 1,236 | `src/features/chat-input/components/chat-input-bar.tsx` |
| 1,214 | `src/features/voice/hooks/use-call-webrtc.ts` |

Full inventory is reproducible with `scripts/audit-structure.cjs` (kept in the repo).

## 2. Target structure

```
src/
  core/            config, constants/layout, i18n, theme, network, errors
  shared/          ui primitives, global hooks, shared types
  features/<fitur>/
    domain/        entities, repositories (interfaces), usecases (pure)
    data/          dto + mappers, datasources, repositories (impl)
    presentation/  locales, constants, components, hooks, pages
server/src/
  core/            db, logger, error handler, middlewares, config
  shared/          base repository, pagination, utils
  features/<fitur>/{domain,data,presentation}
```

Dependency rule: `presentation -> data -> domain`; `domain` imports nothing outward (no React, Fastify, pg, axios, i18n).

## 3. Migration order

1. Foundations: `core/network` (HTTP client), `core/errors`, `shared/` primitives and hooks.
2. i18n: split the two 6.9k-line dictionaries into bounded modules; the public `enTranslations`/`idTranslations` contract stays identical.
3. Feature by feature, starting with the heaviest: split every file over 500 lines by responsibility, then move `api/ -> data/`, `hooks|components -> presentation/`, and extract pure `domain/` usecases.
4. Server: split the engine/routes/services by domain area, add `presentation/controllers|validators|routes`.
5. Remove legacy folders once every import is migrated.

## 4. Per-file split patterns

- React view: page shell -> `components/` sections -> `hooks/` state -> `utils/` helpers.
- Hook: state machine -> pure selectors -> effect wiring.
- API client: `dto/` types -> `datasources/` endpoint functions -> `repositories/` implementation.
- Server service: pure domain functions -> DB repository -> routes/controllers.
- Locale dictionary: bounded chunk files merged by the existing aggregator.

## 5. Verification after every batch

```
node node_modules/typescript/bin/tsc --noEmit --ignoreDeprecations 6.0   # frontend
cd server && npx tsc -p tsconfig.json --noEmit                           # backend
node scripts/audit-structure.cjs                                         # line limit + cycles
```

No behavior change allowed: public exports, props, routes, translation keys and state flow stay identical.

## 6. Progress log

### Layer migration ledger (frontend)

| Feature | domain | data | presentation | Notes |
| --- | --- | --- | --- | --- |
| webhooks | yes | yes | yes | full exemplar |
| notifications | yes | yes | yes | compatibility shims at `types.ts`, `api/` |
| assignments | yes | yes | yes | old folders removed |
| threads | yes | yes | yes | old folders removed |
| auth | partial | yes | - | `github-oauth` datasource |
| voice | partial | yes | - | `speech-adapter` datasource |
| colonies | yes | - | - | `domain/entities/colony.ts` |
| copilot | - | - | yes | components moved |

Pending full migration: apps, atlas-agent, badges, billing, calls, calendar, channels, chat, chat-input, colony-settings, events, friends, gifts, inbox, kanban, media, members, message-requests, onboarding, overlay, profile, quests, shop, user-settings.

- i18n dictionaries split into bounded modules (24 per locale, max 302 lines; identical entry sequence verified against git HEAD).
- Foundation moved: `core/network`, `core/providers`, `core/theme/design-tokens`; `shared/ui`, `shared/utils`, `shared/crypto`, `shared/media`, `shared/native`; `src/lib` retired.
- First full clean-architecture feature: `features/webhooks` (`domain/entities`, `domain/repositories`, pure `domain/usecases`, `data/datasources`, `data/repositories`, `presentation/components`).
- Server services split into bounded modules with thin barrels: family, badges, users/permissions, users/identity-change, voice/atlas-voice, copilot (routes + entitlements), chat/translation, media/retention, auth, billing (routes + order), community (integrations, moderation, boost-reset, notifications/audit, extras routes).
- Frontend god files split across chat-input, chat, user-settings, voice, colony-settings, channels, profile, apps, colonies, shop, quests, calls, calendar, kanban, inbox, badges, atlas-agent.

### `community.engine.js` resolved

14,471 lines in a single `setupCommunityApi(app)` closure with 344 declarations and 458 route registrations. It was split into 56 context-wired chunks plus a 261-line orchestrator by an AST codemod: statements packed into <=280-line chunks, cross-chunk references routed through a shared `__engineCtx` object, and each chunk importing only the requires it uses. Verification: server `tsc` clean, and a mock-app harness comparing every registered route against the original engine reports **1,918 identical route registrations** (method, path, handler name and arity).

### Final verification

- `tsc --noEmit` frontend: exit 0.
- `tsc -p server/tsconfig.json --noEmit`: exit 0.
- `scripts/audit-structure.cjs`: **0 files over 500 lines**, **0 over 350 lines**.
- `scripts/audit-cycles.cjs`: **0 circular dependencies**.
- `scripts/audit-domain-purity.cjs`: **0 purity violations** (99 domain files).
- Engine runtime harness: 1,918/1,918 identical route registrations.

### Backend layers

Server `core/` now holds `config/` and `infrastructure/` (db + socket); `features/` holds the 12 domain folders with their bounded modules and thin barrels. Moving each server feature into `domain/data/presentation` (routes to `presentation/routes`, DB-facing services to `data/repositories`, pure logic to `domain/usecases`) is the remaining structural step, tracked in the ledger above.
