# Kafka and Event Logs — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Write everything down in order, and let each reader keep its own bookmark.

## Choosing a key
| Order needed for | Key |
|---|---|
| One order | Order ID |
| One account | Account ID |
| Nothing | None: spread evenly |

## Commit and crash
process → commit = repeats possible · commit → process = losses possible

## Retention
time (`retention.ms`) · size (`retention.bytes`) · compaction (`cleanup.policy=compact`)

## Durable writing
3 copies, `min.insync.replicas=2`, `acks=all`

## Faulty messages
retry briefly → write to `orders.dlq` with error and origin → commit and go on

## What trips people up
- Automatic commit can confirm messages that are still being processed.
- A rebalance during long processing leads to repeats.
- Newer versions need no ZooKeeper (KRaft).

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
