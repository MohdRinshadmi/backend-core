# Log Aggregation — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. Why aggregate logs centrally?
2. What does a log agent do?
3. Why should applications log to stdout in Kubernetes?

## Intermediate

4. How can logs be lost on the way, and how do you notice?
5. What is the difference between Elasticsearch and Loki for logs?
6. What should be a label in Loki, and what not?

## Advanced

7. How do you deal with multiline stack traces?
8. How do you control the cost of a logging platform?
9. Why are logs a poor source for business-critical records?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Logs of many instances in one place, surviving crashed pods, searchable across services and time.

**2.** It tails log files on the node, remembers the position, adds metadata, parses and filters, and ships to storage with buffering and retries.

**3.** The platform collects stdout uniformly. The app needs no file handling or rotation, and the pipeline can change without deploys.

**4.** When the agent falls behind log rotation, crashes, or drops under backpressure. Monitor its drops, retries and lag, and compare volumes over time.

**5.** Elasticsearch indexes every field: fast arbitrary queries, high cost. Loki indexes only labels and greps compressed chunks: cheap, slower for broad scans.

**6.** Labels: few-valued sources like cluster, namespace, service, level. Not IDs, paths or anything with many values, which stay fields in the line.

**7.** Log errors as structured JSON with the stack as a field. Multiline parsing rules in the agent are a fallback for text logs you cannot change.

**8.** Log less at the source, drop noise in the pipeline, sample, set retention per kind, use cheap storage tiers, and watch volume per service.

**9.** They are best effort: lines can be dropped, delayed or rotated away. Business records need transactional storage.

</details>
