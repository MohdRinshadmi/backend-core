# Replication and Sharding — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/replicas-and-shards.ts`. Why does the user not see their change at first?
2. How much moves with `hash % N`, and how much with logical shards?
3. In the failover part, which writes are lost, and why?

## B. Build

4. Implement read-your-writes with a log position.
5. Get the 20 newest orders over eight shards.
6. Generate IDs without a central counter.
7. Keep one year of logs and delete older ones cheaply.

## C. Reason

8. Choose a shard key for a CRM sold to companies, and say what happens with one giant customer.
9. Reads are at 90% CPU on the primary. Will a replica help?
10. The primary loses its network for 30 seconds, and a replica is promoted. The old primary returns. What must not happen?
