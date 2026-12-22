# CAP and Consistency Models — Cheat Sheet

| Feature | Suitable guarantee |
|---|---|
| Account balance, stock at checkout | Linearizable / serializable |
| Unique username | Linearizable |
| Own profile after editing | Read your writes |
| Chat order | Causal, or one sequencer per room |
| Like counter | Eventual (CRDT counter) |
| Feature flags, config | Eventual with short delay |

| System | Behaviour (typical) |
|---|---|
| etcd, ZooKeeper, Consul | CP, majority needed |
| PostgreSQL with sync replica | Waits for the replica |
| PostgreSQL with async replicas | Primary is current, replicas lag |
| Cassandra | Chosen per query: `ONE`, `QUORUM`, `ALL` |
| DynamoDB | Eventual by default; `ConsistentRead: true` for strong |

| Nodes | Majority | Failures survived |
|---|---|---|
| 3 | 2 | 1 |
| 4 | 3 | 1 |
| 5 | 3 | 2 |
| 7 | 4 | 3 |
