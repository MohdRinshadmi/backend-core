# Load Balancing — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What does a load balancer do?
2. Name three algorithms.
3. What is a health check?

## Intermediate

4. Liveness against readiness?
5. What are sticky sessions, and what speaks against them?
6. How do you replace a server without errors?

## Advanced

7. Why power of two choices?
8. How do you balance gRPC?
9. One server responds quickly but wrongly. How do you protect yourself?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Distributes requests over servers and leaves out those that are not healthy.

**2.** Round robin, least connections, hash.

**3.** A regular request that shows whether a server can work.

**4.** Liveness decides on a restart, readiness on whether traffic is sent.

**5.** A user always goes to the same server. Uneven distribution, and the state is lost if that server fails.

**6.** Take it out, wait until this is known, finish open requests, stop.

**7.** Exponentially shorter queues than by random choice, with only two queries, and no herd with old data.

**8.** Per request: an L7 proxy such as Envoy, or in the client with a list of servers.

**9.** Passive checks by error rate, and an algorithm that takes errors into account and not only open connections.

</details>
