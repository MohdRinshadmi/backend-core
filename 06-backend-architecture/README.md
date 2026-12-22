# Module 06 — Backend Architecture

Architecture is the set of decisions that are expensive to change later. This module covers how to divide code and systems, and how the parts talk to each other when some of them fail.

**Before you start:** Module 03, and Module 04, Topics 05 and 06. Most patterns here build on database transactions.

**By the end you can:** structure a codebase that stays easy to change, decide when splitting a monolith pays off, use queues and logs correctly, and keep data consistent across services without distributed transactions.

The runnable examples simulate brokers with SQLite and memory, so you need neither RabbitMQ nor Kafka. The rules they show are the same.

Every topic folder has the same files: the lesson (`README.md`), `notes.md`, `cheatsheet.md`, `exercises.md`, `solutions.md`, `problems.md`, `interview.md`, `resources.md` and `code/`.

## Topics (in order)

| # | Topic | Runnable code |
|---|-------|---------------|
| 01 | [Layers, Ports and Adapters](01-layers-and-ports/) | yes |
| 02 | [Domain-Driven Design](02-domain-driven-design/) | yes |
| 03 | [Monolith vs Microservices](03-monolith-vs-microservices/) | yes |
| 04 | [Service Communication and API Gateways](04-service-communication/) | yes |
| 05 | [Message Queues](05-message-queues/) | yes |
| 06 | [Kafka and Event Logs](06-kafka/) | yes |
| 07 | [Event-Driven Architecture](07-event-driven-architecture/) | yes |
| 08 | [Outbox and Idempotent Consumers](08-outbox-and-idempotent-consumers/) | yes |
| 09 | [Sagas](09-sagas/) | yes |
| 10 | [CQRS](10-cqrs/) | yes |
| 11 | [Event Sourcing](11-event-sourcing/) | yes |

← [Course index](../README.md)
