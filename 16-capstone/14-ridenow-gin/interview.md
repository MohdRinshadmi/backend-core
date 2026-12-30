# RideNow — Interview Guide

> "Design Uber" is one of the best-known questions in system design interviews. Most people draw it. You have run it, cut it in half, and measured it.

## The project in two minutes

Say it in your own words, with your own numbers:

> "RideNow connects riders and drivers. It is five Go services on Kubernetes: REST and WebSockets outside, gRPC with deadlines inside, and Kafka for everything that may happen a little later.
>
> There are two kinds of data. Positions: 5,000 per second, worthless after 15 seconds. They live in four Redis shards. I wrote a consistent hash ring for it. With 500 virtual nodes, a fifth shard moves … % of the cells, and I added one while cars were driving, without losing any from the map.
>
> And there are rides. One ride has one driver, always. Redis only suggests, and one transaction in PostgreSQL decides, with a unique index behind it.
>
> When I cut off one shard, a quarter of the map is empty, and the answer says so. Rides go on. When I cut off PostgreSQL, there are no new rides, because no ride is better than two cars at one door.
>
> From the request to the first offer, p99 is … ms. The autoscaler goes from 2 to 6 pods, but it needs … seconds. So I keep space for this time.
>
> The hardest part was not matching. It was a deployment: thousands of phones that all want to come back in the same second."

## Decisions and trade-offs

| Decision | Instead of | What it costs |
|----------|------------|---------------|
| Redis for positions, without a disk | PostgreSQL with PostGIS | Everything is gone after a crash. In return, … writes per second, and after one second, all phones have reported again |
| Consistent hashing | `hash % n` | A ring that all pods must agree on. In return, 20% move, and not 80% |
| Cells, and one index for each | One large index for each city | A search asks several cells and shards. In return, the load is shared |
| An answer without a part | An error | Maybe not the closest car. In return, three quarters of the city notice nothing |
| PostgreSQL decides about rides | A lock in Redis | No rides without PostgreSQL. In return, a promise that I can keep |
| One offer after the other | Asking five drivers at once | Up to … seconds longer. In return, nobody taps on "yes" for nothing |
| gRPC inside | REST everywhere | Generated code, harder to look at. In return, contracts, deadlines, streams |
| Every edge pod reads all events | Routing to the right pod | Each pod reads … times too much. In return, no table "who is where" for rides |
| Acks for groups | An ack for each position | The phone knows it a little later. In return, … % fewer messages |

## Ten questions

Answer aloud before you open the answers.

**Basic**

1. Why WebSockets, and not asking every second?
2. What is a deadline, and how is it different from a timeout?
3. How do you find the closest cars?

**Intermediate**

4. What is consistent hashing, and what are virtual nodes for?
5. How do you make sure that one ride has one driver?
6. What happens to 5,000 connections when you deploy?
7. Why does your autoscaler not help in the first minute?

**Advanced**

8. Is your system CP or AP?
9. How would you add a shard while everything is running?
10. All drivers are at the airport. What breaks first?

<details>
<summary><strong>Answers</strong></summary>

**1.** The server must be able to speak first: an offer has to be on the phone in a moment. And one position per second as an HTTP request would send headers and tokens again and again. A connection costs something, too: memory, heartbeats, and a plan for deployments. If only the server spoke, server-sent events would be enough. For something that changes once per minute, asking is fine.

**2.** A timeout is how long *I* wait for one call. A deadline is the moment in which the result is worth nothing any more, for everybody. gRPC passes it on: if the edge has 150 ms and 60 are gone, the next service gets 90. So nobody works for somebody who has already left. With separate timeouts, the service in the back still calculates while the rider has seen the error long ago.

**3.** The world is cut into cells. I take all cells that touch the circle, not only my own, or I miss the car across the street. For each cell, a shard has a geo index, which gives me the closest ones, sorted. I ask all shards at the same time, throw away old and busy drivers, and merge. The straight line is not the way of a car. A river between us makes it wrong. The next step would be to take the best 20 and ask a routing service for the real time.

**4.** Each shard has many points on a circle, and a key belongs to the next point. If a shard is added, it only takes the keys just before its points, about one fifth with five shards. With `hash % n`, 80% would move. With one point for each shard, the parts are very different in size. I measured up to 3.6 times the average. Virtual nodes even it out: with 500, it is under 1.25 times.

**5.** Redis only says who may be free. The yes is one transaction in PostgreSQL: the offer must be open and in time, and the ride must still be searching. If one of them is not true, nothing happens. Behind it, there is a unique index on the driver for active rides. So even if my code is wrong, the second ride is refused. A lock in Redis would not be enough: it can end while its owner is still working.

**6.** The pod says that it is not ready, so nobody new comes. Then it closes its connections with `1001`, spread over ten seconds. Each phone waits for a random time up to two seconds, takes a new ticket, and connects to another pod. After this, it reads its ride, because messages from in between are lost. Without spreading, all of them come back in the same second, and the first thing that breaks is checking tokens for tickets.

**7.** Metrics are collected every 15 seconds, the HPA looks every 15 seconds, then the pod must be scheduled, start, and become ready. For me it was … seconds. And after it, the new pod has no work, because old connections stay where they are. So I scale at 60% of the CPU and not at 90%, connections have a maximum age, and for Friday evening, the minimum is higher from 22:00 on. Until then, limits protect the system.

**8.** It is not one or the other. It is a choice for each operation, and only for the time in which the network is cut. Positions are available: I answer with what I can reach, and say that it is not everything. Rides are consistent: without PostgreSQL, nobody gets a new one. And when nothing is broken, the question is another one: how much time do I pay for how fresh a value? A position may be three seconds old.

**9.** First, all pods learn the new ring as "next". From then on, they write to both and read from both. After the time to live of a position, the new shard has everything, because every phone has reported since then. Then the new ring is the only one. No data is copied. This only works because positions are written again all the time. With rides, I would have to copy, compare, and then change over.

**10.** The shard with this cell. Consistent hashing shares cells, and not cars. All writes for the airport go to one Redis. I would see it in the load for each shard. Two ways out: smaller cells in busy places, which H3 can do, or splitting one cell by driver ID into some parts, which a search then has to ask together. It is the same problem as a hot key in a shop, and the same answer: split what you write, and add it up when you read.

</details>

## Be ready to show

- The ring: a chart with virtual nodes, balance and movement
- A map with a hole, while a shard is cut off, and the rides that go on
- The transaction for "yes", and the test with 20 at once
- The timeline of the autoscaler, with every second explained
- A deployment with thousands of open connections
- Your postmortem, and the action that you have done

---

← [Rubric](rubric.md) · [All projects](../README.md) →
