# Kafka and Event Logs — Cheat Sheet

```bash
kafka-topics.sh --bootstrap-server localhost:9092 --create --topic orders --partitions 12 --replication-factor 3
kafka-console-consumer.sh --bootstrap-server localhost:9092 --topic orders --from-beginning --property print.key=true
kafka-consumer-groups.sh --bootstrap-server localhost:9092 --describe --group billing        # LAG column
kafka-consumer-groups.sh --bootstrap-server localhost:9092 --group billing --topic orders \
  --reset-offsets --to-datetime 2026-01-31T00:00:00.000 --execute                            # the group must be stopped
```

```ts
// kafkajs
await producer.send({ topic: "orders", acks: -1, messages: [{ key: order.id, value: JSON.stringify(event) }] });
await consumer.run({ eachMessage: async ({ message }) => handleIdempotently(message) });
```

| Product | Remark |
|---|---|
| Apache Kafka | The original |
| Redpanda | Same protocol, a single program |
| Amazon Kinesis, Google Pub/Sub, Azure Event Hubs | Managed, similar ideas |
| NATS JetStream, Redis Streams | Smaller and simpler |

`partitions ≥ desired throughput ÷ throughput of one consumer`, with room to grow.
