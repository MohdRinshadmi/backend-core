# Outbox and Idempotent Consumers — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
One transaction for data + event. Repeats are allowed, losses are not.

## The whole path
```
[change + outbox]  → relay → broker → [inbox + effect] → ack
   transaction                           transaction
```
At every arrow the process may die. The worst result is a repeat.

## Recognising repeats
| Way | Example |
|---|---|
| Repeatable by nature | Set a status, upsert |
| Business key | `UNIQUE (order_id)` on invoices |
| Sequence number | Ignore what is not newer |
| Inbox table | `(consumer, event_id)` |
| Idempotency key at the provider | Payment APIs |

## Order
Publish in the order of the rows, with the subject as key. One failing event should hold up only its own subject.

## What trips people up
- The same event has different message IDs at the broker.
- An inbox shared by several consumers needs the consumer's name in the key.
- `LISTEN/NOTIFY` can wake the relay, but does not replace the table.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
