# API Tests — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Real requests to the running app. Check status, headers, body, like a client.

## Per endpoint
auth · access control (A vs B) · validation and malformed input · success status and headers · exact schema · errors without internals · concurrency (idempotency, double submit) · limits

## Setup
port 0 · real database isolated per test · stub third-party APIs (MSW, nock, fake adapter) · schema validation on every response

## What trips people up
- Happy paths only.
- No cross-user tests.
- Status checked, body ignored.
- Fixed ports.
- Real third-party calls.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
