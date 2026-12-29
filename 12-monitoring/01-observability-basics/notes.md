# Observability Basics — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
metrics: THAT · traces: WHERE · wide events/logs: WHO and WHY · profiles: WHICH CODE

## Cost
metrics: fixed per series · logs and traces: grow with traffic · labels with many values turn metrics into logs

## Instrument
one wide event per request · RED metrics per endpoint · trace context on every call · the same names everywhere

## Monitoring vs observability
known failures, predefined · unknown failures, questions afterwards · you need both

## What trips people up
- A dashboard can only show what someone thought of in advance.
- One trace is an example, not a statistic.
- Free-text logs cannot be grouped.
- IDs as metric labels explode the bill.
- Different names for the same field in each service make joins impossible.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
