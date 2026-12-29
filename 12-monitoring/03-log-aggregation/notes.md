# Log Aggregation — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
stdout → rotated files on the node → agent (DaemonSet) → process → store → UI. The app knows only stdout.

## Loss
default 5 × 10 MiB per container · agent behind longer than that = lines gone · monitor the agent, give it buffers

## Stores
Elasticsearch: index every field, fast anything, expensive · Loki: index labels, grep compressed chunks, cheap · ClickHouse: columns + SQL

## Labels
few values: cluster, namespace, service, level · everything else is a field in the line, filtered at query time

## What trips people up
- A quiet log can mean a dead agent.
- Multiline text logs become many events.
- user_id or path as a label explodes streams.
- Logs are best effort: never the only record of money or audits.
- One retention for everything is wrong in both directions.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
