# Topic 03 — Log Aggregation

> Fifty pods write logs, and pods die with their logs. Aggregation moves every line to one place before it is gone, and makes it searchable at a price you can pay.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 10 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

**The post in a large company.**

Every office has an out-tray (**stdout**). It holds only so many letters. When it is full, the oldest are thrown away (**log rotation**). A messenger empties all trays on the floor regularly (**the agent**). If the messenger is ill for a day, letters are lost.

In the mail room, letters are sorted. One mail room opens every letter and indexes every word, so anything can be found at once, but it needs a huge archive and many clerks (**Elasticsearch**). Another only sorts by sender and department into boxes, and reads through a box when asked (**Loki**). Cheap to store, slower to search.

If the second mail room made one box per *employee* instead of per department, it would need thousands of half-empty boxes (**label cardinality**).

## The problem

`kubectl logs` shows one pod's logs, while the pod lives. Then:

- 50 pods across 10 nodes: which one logged the error?
- The pod crashed and was replaced. Its logs are gone.
- The question is "all 500 errors for customer 42 in the last week, across all services".

Logs must leave the pod, be collected centrally, parsed, and stored in a system built for searching.

## The pipeline

```
app → stdout → container runtime → /var/log/pods/… on the node → agent → processing → storage → query UI
```

| Stage | Tools | Job |
|---|---|---|
| **Agent** (one per node, a DaemonSet) | Fluent Bit, Vector, Grafana Alloy, OpenTelemetry Collector | Tail the log files, remember the position, add Kubernetes metadata (pod, namespace, labels) |
| **Processing** | The same tools, or a central tier | Parse JSON, drop noise, redact, sample, route |
| **Storage** | Elasticsearch/OpenSearch, Loki, ClickHouse, cloud services | Store and index |
| **UI** | Kibana, Grafana, the cloud's console | Search, graphs, alerts |

The application only writes JSON to stdout (Topic 02). It knows nothing about the pipeline, and the pipeline can change without a deploy.

## What gets lost

On each node, the container runtime writes stdout to files and rotates them: by default **5 files of 10 MiB per container**. The agent reads them and remembers where it stopped. If it falls behind by more than the files hold, lines are deleted before anyone reads them.

From the script, with 300-byte lines:

| Situation | The node keeps | Lines lost |
|---|---|---|
| 1,000 lines/s, agent down 60 s | 2.9 min | 0 |
| 1,000 lines/s, agent down 5 min | 2.9 min | **125,238** |
| 3,000 lines/s, agent down 2 min | 1.0 min | **185,238** |

More traffic means less time in the buffer. The agent is down during its own upgrades, when it is OOMKilled, or when the backend is slow and it applies backpressure.

- Give the agent enough memory and a **disk buffer** for backend outages.
- Raise `containerLogMaxSize` / `containerLogMaxFiles` for chatty services, or log less.
- **Monitor the agent**: dropped records, retries, lag. A silent agent looks exactly like a quiet system.

Logs are a best-effort signal. Never use them as the only record of something that must not be lost, like payments or audit events. Those belong in a database.

## Multiline stack traces

A stack trace in a text log is many lines. A line-based shipper turns each line into its own event. From the script, one error:

| Format | Events | Result |
|---|---|---|
| Text | **6** | 4 events without a level, and the error event has no stack |
| JSON | 2 | The stack is a field of the error event |

Multiline parsers (rules like "a line starting with whitespace belongs to the previous one") exist, but break on every unusual format. Logging errors as JSON with `err.stack` as a field avoids the problem entirely.

## Two ways to store logs

**Index everything** (Elasticsearch, OpenSearch). Every field and word goes into an inverted index (Module 10, Topic 06). Any query is fast.

**Index labels, grep the rest** (Loki, and similar). Only a few labels (service, namespace, level) are indexed. Lines are stored in compressed chunks per **stream** (one combination of label values), and a query selects streams by label, then scans their lines.

From the script, 100,000 lines, 12 MB raw:

| | Index everything | Labels + chunks |
|---|---|---|
| Index | 800,000 entries | **20 streams** |
| Stored | Documents plus index, often larger than raw | **0.9 MB** compressed |
| `status=500 AND route=/checkout` | Reads 5,020 index entries | Reads 19,812 lines of `{service="api"}` |

| | Elasticsearch / OpenSearch | Loki |
|---|---|---|
| Query speed | Fast for any field | Fast when labels narrow it down, slower for broad scans |
| Storage cost | High (index, replicas, fast disks) | Low (compressed chunks in object storage) |
| Strong at | Full-text search, analytics, unknown questions | Cheap retention, "show me this service's logs around 14:05" |
| Query language | KQL, Lucene, ES|QL | LogQL |

ClickHouse-based stores sit in between: columns compressed well, and SQL that scans fast.

## Labels: few values only

In Loki, every combination of label values is a stream with its own chunks. From the script:

| Labels | Streams | Compressed |
|---|---|---|
| `{service, level}` | 20 | 0.9 MB |
| `{service, level, user_id}` | **73,979** | **8.9 MB** |

Thousands of tiny chunks compress badly, the index explodes, and queries slow down. The same mistake makes metrics expensive (Topic 04).

**Labels** are for where a line came from: cluster, namespace, service, level. **Fields inside the line** are for what it is about: user, order, request ID. Filter on them in the query:

```logql
{service="api", level="error"} | json | user_id="u42"
```

## Retention and cost

- **Set retention per kind**: debug and access logs for days, application logs for weeks, audit logs for as long as the law says, in a separate store.
- **Tiers**: recent data on fast storage, older data in cheap object storage, deleted at the end.
- **Drop noise in the pipeline**: health checks, successful static file requests, chatty libraries.
- **Know the price per GB** of ingest and per GB-month of storage, and watch volume per service. One deploy with a debug flag can double the bill.

## In production

- **Agents as a DaemonSet**, with resources, a disk buffer and their own dashboards and alerts.
- **Enrich centrally** with pod, namespace, node and version, so the app does not have to.
- **Redact in the pipeline too**, as a safety net behind the logger (Topic 02).
- **Link to traces**: a `trace_id` field and a "view trace" link in the UI (Topic 08).
- **Alert on metrics where possible.** Log-based alerts are useful for rare events, but depend on the pipeline being healthy.

## Common mistakes

- Relying on `kubectl logs` and losing the logs of crashed pods.
- No monitoring of the agent, and silent gaps in the logs.
- Text logs with multiline stack traces.
- High-cardinality labels in Loki (user, request ID, URL path).
- One retention for everything, either too short for audits or too long for the budget.
- Logs as the only record of business events.

## Advantages and disadvantages

**Advantages**

- All logs of all services in one place, surviving the pods that wrote them.
- Queries across services, time ranges and fields.
- The pipeline can parse, redact and route without touching applications.

**Disadvantages**

- Another distributed system to run, scale and monitor.
- Costs grow with traffic, and grow fast with careless logging.
- Best effort: lines can be lost under pressure.

## When to use it, and when not

**Use it when**

- More than one instance of anything runs in production.

**Avoid it when**

- Running your own Elasticsearch cluster for a few services. A managed service, or Loki with object storage, costs far less effort.

## Interview questions

**How do logs get from a pod to a search UI in Kubernetes?** The app writes to stdout, the container runtime writes it to rotated files on the node, an agent running as a DaemonSet tails them, adds Kubernetes metadata, parses and filters, and sends them to a store like Elasticsearch or Loki, which a UI queries.

**When would you choose Loki over Elasticsearch?** When cost and retention matter more than fast full-text search over every field. Loki indexes only labels and stores compressed chunks in object storage, so it is cheap, and good for looking at a service's logs in a time range. Elasticsearch indexes everything, which costs more but answers arbitrary queries fast.

## Exercises

1. A service logs 2,000 lines per second of 300 bytes. How long can its log agent be down before lines are lost, with default rotation?
2. Why should `request_id` not be a Loki label?

<details><summary>Answers</summary>

1. 50 MiB / (2,000 × 300 bytes) ≈ 87 seconds.
2. Every request would create its own stream: millions of tiny chunks, a huge index and slow queries. Keep it as a field and filter with `| json | request_id="…"`.
</details>

## Summary

Logs leave the pod through stdout, rotated files on the node and an agent that ships them to central storage. If the agent falls behind the rotation, lines are lost, so monitor it and give it buffers. Log errors as JSON so stack traces stay in one event. Elasticsearch indexes everything for fast arbitrary queries at a high cost. Loki indexes a few labels and greps compressed chunks, cheap to store but slower to scan. Labels must have few values. Set retention per kind of log, and drop noise in the pipeline.

## Quiz

1. Where does a container's stdout go on a Kubernetes node?
2. Why can logs be lost when the agent is down?
3. What problem do JSON logs solve for stack traces?
4. What does Loki index, and what not?
5. What is a stream in Loki?

<details><summary>Quiz answers</summary>

1. Into log files under `/var/log/pods`, written and rotated by the container runtime.
2. The files are rotated after a fixed size. Lines rotated away before the agent reads them are gone.
3. The whole stack is one field of one event, instead of many unrelated lines.
4. It indexes labels only. Line contents are stored compressed and scanned at query time.
5. One combination of label values, stored as its own sequence of chunks.

</details>

## Runnable code

- [code/log-pipeline.ts](code/log-pipeline.ts): Lines lost when the agent falls behind rotation, a stack trace torn into events, 100,000 lines indexed fully and stored as labelled compressed chunks (real gzip), and what a user ID label does to it

---

← [Structured Logging](../02-structured-logging/) · [Metrics and Prometheus](../04-metrics-and-prometheus/) →
