# Configuration — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Everything that differs between deployments of one build, read from outside the code, validated once at startup, frozen.

## Rules
one schema · one loader · read `process.env` in one file · fail at startup with every error · log effective config with sources, secrets masked · validate dynamic reloads, keep last known good · roll config out like code

## Numbers from the script
- Ad hoc: 0 of 6 mistakes caught at startup, 4 silently wrong.
- Schema: 5 caught in one message, the sixth parsed correctly.
- Bad dynamic push: 121,500 of 240,000 requests failed as-is, 0 with last known good.

## What trips people up
- `Boolean("false") === true`.
- `Number(x) || default` hides typos.
- Defaults for required settings.
- Branching on `NODE_ENV`.
- Dynamic config with no canary.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
