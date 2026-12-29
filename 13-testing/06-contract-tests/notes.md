# Contract Tests — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Consumers record what they use. Providers verify every consumer contract in their own CI. Breaking changes fail before deploy.

## Pieces
consumer test against a mock → contract (pact) · provider verification with provider states · matchers (types, not values) · broker · can-i-deploy

## Compatibility
tolerant readers · adding is safe · removing needs no users (contracts prove it) or expand/contract · never change types

## What trips people up
- Exact values in contracts.
- Contracts listing everything, not what is used.
- Provider-written contracts.
- No deploy gate.
- Strict readers.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
