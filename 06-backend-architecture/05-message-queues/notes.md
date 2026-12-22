# Message Queues — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Keep the work safe until somebody has demonstrably finished it.

## Life of a message
ready → hidden (in work) → ack: gone · nack or timeout: ready again · too often: DLQ

## Calculating workers
`workers busy = messages per second × seconds per message` (Little's Law), plus 30% headroom.

## RabbitMQ words
producer → **exchange** → binding → **queue** → consumer. Exchange types: direct, topic, fanout, headers.

## Retry or DLQ?
| Error | Do |
|---|---|
| Network, 503, lock conflict | Retry with a growing pause |
| Invalid data, unknown type | DLQ at once |
| Bug in the handler | DLQ, fix, then send again |

## What trips people up
- The ack belongs to one *delivery*. After a timeout, the old ack is no longer valid.
- A DLQ needs a tool to send messages back.
- Jobs queued before COMMIT: the worker looks for a row that does not exist yet.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
