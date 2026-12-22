# Kafka and Event Logs — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is Kafka?
2. What is a partition?
3. What is a consumer group?

## Intermediate

4. Kafka or RabbitMQ?
5. How do you keep order?
6. How do you avoid losing messages?

## Advanced

7. What does exactly-once mean in Kafka?
8. How do you choose the number of partitions?
9. How do you handle changes to the message format?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A distributed, durable, partitioned log that many producers write and many consumers read.

**2.** An ordered part of a topic, and the unit of parallel work.

**3.** Consumers that share the partitions of a topic, so each message is processed once per group.

**4.** Kafka for event streams with many readers, replay and high throughput. RabbitMQ for jobs with routing, priorities and acks per message.

**5.** With a key, so that related messages land in one partition.

**6.** `acks=all`, three copies with at least two in sync, and committing only after processing.

**7.** Reading, processing and writing within Kafka in one transaction. For outside effects you still need idempotence.

**8.** From target throughput divided by what one consumer achieves, with room for growth. Too many cost files, memory and time in failover.

**9.** A schema registry with compatibility rules: add only optional fields, never change the meaning, use a new topic for a break.

</details>
