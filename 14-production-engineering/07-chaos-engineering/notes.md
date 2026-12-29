# Chaos Engineering — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
A controlled experiment: steady state, hypothesis, injected fault, limited blast radius, automatic abort, learn.

## Rules
user-facing steady state · one hypothesis per experiment · start small (staging, one instance, a share of traffic) · automatic abort conditions · tested stop button · announce · fix findings · automate what passes

## Numbers from the script
- Naive checkout, +800 ms on 10% of calls: p99 about 850 ms, hypothesis fails.
- Naive checkout, 503 on 10%: aborted after 49 requests.
- Resilient checkout (150 ms timeout, fallback): every experiment holds.

## What trips people up
- No hypothesis.
- Human-watched abort conditions.
- Starting with the largest experiment.
- Not fixing what was found.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
