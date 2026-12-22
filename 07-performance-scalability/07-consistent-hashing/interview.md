# Consistent Hashing — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is consistent hashing?
2. What is wrong with `hash % n`?
3. How does the ring work?

## Intermediate

4. What are virtual nodes?
5. How do you find the server for a key quickly?
6. Where is it used in practice?

## Advanced

7. Ring or fixed slots?
8. How do you deal with hot keys?
9. When is rendezvous hashing better?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A way of assigning keys to servers in which only a small part moves when a server is added or removed.

**2.** When `n` changes, nearly all keys get another server.

**3.** Servers and keys get places on a circle. The next server clockwise is responsible.

**4.** Many points per server on the ring, for even shares and an even takeover in case of failure.

**5.** Binary search in the sorted list of points.

**6.** Distributed caches, Cassandra, DynamoDB, CDNs, distributing connections and rooms.

**7.** The ring needs only the list of servers. Slots need a table, but allow you to plan and move single ones, including hot ones.

**8.** Bounded loads, several copies of the key, a local cache. Distribution by hash alone does not help.

**9.** With few servers: no data structure, very even, replicas by simply taking the highest k values.

</details>
