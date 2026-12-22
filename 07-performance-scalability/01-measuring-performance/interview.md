# Measuring Performance — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. Latency and throughput?
2. What is p99?
3. What do you do first if something is slow?

## Intermediate

4. How do you size a connection pool?
5. Why does latency rise long before the CPU reaches 100%?
6. Open and closed load model?

## Advanced

7. What is coordinated omission, and how do you avoid it?
8. How do you reduce tail latency with many parallel calls?
9. How do you combine percentiles of several servers?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Time per request, and completed requests per unit of time.

**2.** The value that 99% of the requests do not exceed.

**3.** Measure where the time goes: trace, logs, profile.

**4.** With Little's Law: requests per second × the time a connection is held, plus a reserve, below the limit of the database.

**5.** Requests arrive irregularly and queue up. Waiting grows as 1 / (1 − utilisation).

**6.** Closed: a fixed number of users, each waiting for its answer. Open: requests arrive regardless of how quickly you answer. Real traffic is mostly open.

**7.** The tool and the server slow down together, so waiting requests are never counted. Send at a fixed rate, and measure from the planned time.

**8.** Fewer calls, deadlines with partial results, hedged requests (a second one after the p95 time), and separating large from small work.

**9.** By merging histograms, not by averaging percentiles.

</details>
