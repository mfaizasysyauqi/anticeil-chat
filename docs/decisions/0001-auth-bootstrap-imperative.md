# Auth bootstrap stays imperative (outside TanStack Query)

## Decision
The OAuth code claim (`POST /v1/authn/federated/claim`) and the session bootstrap read (`GET /v1/users/me/bootstrap`) in `useAuthSessionBootstrap` remain imperative `api.request` calls and are not modelled as `useQuery`/`useMutation`. Side-effect calls in the same flow that fit a mutation (colony SSO auto-join) do go through `useMutation`.

## Context
Item 9 of the performance roadmap standardises data fetching on TanStack Query. A scan of `src` shows every other data hook now uses TanStack Query. The auth bootstrap is the last file that calls the API directly, and it sequences: read `?code`/`?token` from the URL, exchange or claim it, persist the session, load `/me/bootstrap`, hydrate user/settings/family/2FA and clean the URL.

## Why
These calls are not renderable server state: they run exactly once per OAuth callback, depend on one-shot URL parameters, must run in strict order, and their failures drive login redirects rather than query retries or refetch. Modelling them as a query would add cache keys, retries and refetch semantics that must immediately be disabled again, while `useMutation` gives no state benefit for a flow that runs before the app shell renders.

The rejected alternative was modelling `/me/bootstrap` as `useQuery(['me'])`; it would couple login sequencing to the cache lifecycle and risk serving a stale identity after an account switch.

## Consequences
- The exception is explicit and documented here; new data hooks should still use TanStack Query.
- The one side-effect call that fits a mutation (colony SSO auto-join) is migrated.
- If auth is ever refactored into a router-level guard, this decision can be revisited.
