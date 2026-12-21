# Auth emails are sent synchronously (not through the event bus)

## Decision
Verification and password-reset emails are sent inline from the auth service (`EmailFlow` -> `Mailer`) during the HTTP request, not published onto `Core.Events.EventBus`.

## Context
The event bus is a `Phoenix.PubSub` fan-out used for realtime domain notifications (badges, community notifications, presence, automod), where publishers do not care about subscribers. Auth mail has exactly one consumer (the requester) and its outcome changes the HTTP response: sign-up answers `requiresEmailVerification` based on whether the mail was dispatched, and the reset flow must not report success if nothing could be sent.

## Why
There is no durable queue: bus subscribers run in-process, so a crash between publish and handling loses the email silently. Auth mail must not be lost, and the caller needs the dispatch result. The bus is a notification fan-out, not a work queue, so routing side effects through it would also be inconsistent with its existing usage.

The rejected alternatives were an Oban-style job queue (not a dependency of this project) and a fire-and-forget `Task`. Both add failure modes without improving the user-visible contract.

## Consequences
- Mail dispatch latency (the Resend HTTP round-trip) is part of the auth request; the UI shows a loading state.
- If a durable job queue is ever added, dispatch can move behind an event without changing the API contract.
