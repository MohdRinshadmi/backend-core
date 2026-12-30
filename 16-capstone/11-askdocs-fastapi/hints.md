# AskDocs — Hints

> Read a section only when you are stuck there. Each hint points in a direction. None is a full solution.

## Embeddings in ten lines

1. A model turns a text into a list of numbers, for example 384 of them. This list is a **vector**.
2. Texts with a similar meaning get vectors that point in a similar direction.
3. So "find similar texts" becomes "find near vectors". This is geometry, and no magic.
4. "Near" is the cosine of the angle. If all vectors have length 1 (**normalized**), the dot product gives the same order.
5. Vectors of two different models have nothing to do with each other. A new model means a new index.
6. The model reads only the first 256 (MiniLM) or 512 (bge) tokens, and is silent about the rest. This is why you cut texts.
7. There is always a nearest vector, also for nonsense. A vector search never says "nothing found".
8. Numbers and codes look alike to a model. E-4711 and E-4171 are nearly the same to it.
9. Some models want a prefix before a *question*. bge does. Read the model card.
10. Comparing with every vector is exact and slow. HNSW is a graph that is fast and nearly right.

## Architecture

- **Ask of each system: may I delete it?** If the answer is no, and it is not PostgreSQL, something is in the wrong place.
- **An event is a hint, and not the truth.** An indexer that reads the newest state for each event does not care about events that come twice or too late.
- **Be wrong in the harmless direction.** Late for a new right, never late for one that is gone.
- Four services do not mean four repositories. One lockfile and one image for three of them saves you weeks.

## M1: the cluster

- `iss` in the token is the address that the *browser* sees (`http://localhost:8180/…`). In the cluster, this address leads nowhere. So the issuer is a text to compare, and `OIDC_JWKS_URL` is the address to call. Look at the hostname settings of Keycloak.
- `extraPortMappings` in the kind configuration opens ports on your machine. They can only be set when the cluster is created.
- `kind load docker-image` puts an image into the cluster. With the tag `latest`, Kubernetes tries to pull it anyway.
- A liveness probe that asks the database restarts all pods when the database is slow. Then the database is slow *and* everybody connects at once.
- Startup probe of the embedder: `failureThreshold × periodSeconds` must be longer than the slowest start. Measure with a CPU limit.
- A network policy "deny all" for outgoing traffic also forbids DNS. Allow port 53 to `kube-system`, for UDP and TCP.
- To see whether policies are enforced, try a connection that must fail. A policy without a network that supports it is only a text file.
- On Linux, `host.docker.internal` does not exist in the cluster. The gateway address of the Docker network `kind` plus `hostAliases` in the pod of the worker does the same.
- Ten first requests of one person: `INSERT … ON CONFLICT DO NOTHING`, and then `SELECT`.
- An unknown `kid` in every request is an attack on Keycloak through you. That is why you load keys at most once a minute.

## M2: reading

- httpx has timeouts for connecting, reading and writing, and none for the whole request. `asyncio.timeout()` around everything has.
- Read the body as a stream, and count the bytes *after* decompression.
- `follow_redirects=False`, and follow yourself: each new address goes through the same check.
- Checking the name of the host is not enough if somebody controls its DNS. A list of allowed names from your configuration makes this much smaller. Network policies do the rest.
- `Retry-After` can be a number or a date.
- A limit for each wiki over several workers: a small table with slots, or `pg_try_advisory_lock` with a number from 1 to `SYNC_CONCURRENCY`. A semaphore in Python knows only its own process.
- A regular expression is not a parser for HTML. `<script>` in a comment, `&amp;`, a heading in a heading: take a library.
- Put the title and the headings *into* the text that gets a vector. A passage "Call 0170-5550199" alone means nothing.
- Sentences: "e.g. 3.5 kg" has three dots and no end. It does not have to be perfect. It must never lose a character.
- "Who is the last one?": each job ends in a transaction that also counts down in `syncs`. Whoever reaches zero closes the sync. The row lock puts them in a line.
- Before saving a processed text: is my version still the newest? `UPDATE … WHERE version = $1`. Zero rows means that somebody was faster, and you throw your work away.

## M3: following the database

- The default key of an event is the primary key of its table. For `passages`, it is `(document_id, version, number)`, so the passages of one document go to many partitions. Two ways out: `message.key.columns` of Debezium, or do not capture `passages` at all.
- The second way is easier. Capture `documents`. When the worker has finished a text, it raises `revision` in the same transaction in which it saves the passages. One change, one event, one key.
- Use `publication.autocreate.mode=filtered` or your own publication. The default is *all tables*.
- After a delete, Debezium sends the event and then an empty message with the same key (a tombstone). An indexer that does `json.loads(None)` finds out at the first deletion.
- A long text that did not change is missing in an update event, because PostgreSQL does not write it into the log again. Another reason to read the newest state yourself.
- `version_type=external` refuses *equal* versions, too. When you restrict a document, its text stays at version 3, so the change would be refused. This is why `revision` exists.
- An event that comes twice gives a conflict (`409` for this one item). Count it, and go on.
- OpenSearch remembers the version of a *deleted* document only for 60 seconds (`index.gc_deletes`). An event that is older than this can bring a dead document back. If you read the newest state before each write, there is nothing to bring back.
- `delete_by_query` finds only what has been refreshed. Passages that were written half a second ago stay. You know how many passages the old version had: delete them by ID.
- An index that nobody searches for a while stops refreshing, unless you set `refresh_interval` yourself.
- `bulk` answers `200` with `errors: true`. Look at each item.
- With `enable_auto_commit`, the offset moves while your work is still running. After a crash, these events are gone.
- A group of events that takes longer than `max_poll_interval_ms` costs you your partitions. Someone else begins with the same work.
- Lag in *messages* says little. Lag in *seconds* is what you promised.

## M4: search

- `sentence-transformers` brings PyTorch with it, which is some gigabytes. `onnxruntime` with `tokenizers` runs the same model in a much smaller image. Then pooling is your job: the mean of all tokens with the mask for MiniLM, the first token for bge.
- Compare your first vector with the one from the reference library. The cosine should be 0.999 or more. Wrong pooling does not crash. It is only bad.
- One thread for each core is not always the best. In a container, the runtime may see all cores of the machine and not your limit.
- `run_in_executor` or `anyio.to_thread` keeps the event loop free. ONNX Runtime releases the GIL while it calculates.
- RRF: the score is the sum of `1 / (k + rank)` over both lists, with `k = 60` as a usual start. It uses no scores, so it does not matter that BM25 gives 14.2 and the cosine 0.71.
- One passage for each document: *before* you cut the list to 10, not afterwards.
- `E-4711` becomes `e` and `4711` in the standard analyzer. A second field with a pattern tokenizer or a `word_delimiter_graph` filter that keeps the original gives a strong signal.
- A question that is only a code should look like one: if words match a code exactly, they deserve more weight.
- A circuit breaker with three states is 40 lines. The half-open state lets *one* question through, and not all.
- Switch: `POST /_aliases` with `remove` and `add` in one request. There is no moment between them.
- New index while changes come: start a second indexer with its own consumer group for the new index, *then* copy from PostgreSQL. The external version makes the order unimportant. When its lag is small and the numbers fit, switch.
- Hybrid in OpenSearch itself: a `hybrid` query plus a pipeline with the `score-ranker-processor`. Fewer round trips, and less control. This is a good ADR.

## M5: rights

- Three questions, one function: which spaces (from grants to me, my groups, everyone), am I the owner, and is the document restricted?
- Put spaces into the query as a `terms` filter. With 500 spaces, this is no problem. So a new grant needs *no* event for the index: the document has not changed.
- Restricted documents need their list of readers in the index, as `user:…` and `group:…`. One change touches all passages of one document, and nothing else.
- Efficient filtering: the `filter` *inside* of the `knn` clause. `post_filter` takes the 50 nearest first, and then throws away 48 of them.
- The last check needs one query for all candidates: `WHERE id = ANY(…)` and the rule. Ask for more candidates than you show, or lists become short after a change.
- The check gives you more for free: `version` and `deleted_at` are there, too.
- `404` for a document that somebody may not see, `403` for something that they can see and may not change. The contract has the table.
- Time is a hint as well. If hidden documents make a search slower, somebody can measure it. How large is the effect in your case?

## M6: relevance

- nDCG: the gain of each result, divided by `log2(rank + 1)`, added up, and divided by the same sum for the perfect order.
- Why hybrid loses at first: the question "how do I get my money back" matches "how", "do", "I" and "my" in dozens of documents. For BM25, one of them is rank 1. For RRF, rank 1 is rank 1.
- Three changes did most of the work in our measurements: no stop words, at least 60% of the words must be there (`minimum_should_match`), and codes in one piece.
- These changes cost the word search some answers. In a hybrid, this is fine: it should be silent when it does not know.
- With 31 questions, one question is worth 0.03. A difference of 0.01 is noise.
- Print the questions that became worse. An average hides them.

## M7: tracing

- The usual sampler follows the caller: if the header says "not sampled", nothing is recorded. The collector should decide, so set `OTEL_TRACES_SAMPLER=always_on`.
- `documents.traceparent` is written in the same transaction as the change. The indexer reads it and starts its span with this as its parent. Debezium does not need to know.
- `TraceContextTextMapPropagator` from the SDK writes and reads the header into any dictionary. So also into a column.
- An event group: start one span for the group, with a *link* to each document, and one child span in the trace of each document.
- At the time of writing, there is no ready instrumentation for OpenSearch in the contrib repository. Write one span around your client, with `db.system.name` = `opensearch`, the operation and the index. Without the question.
- Spans that wait in memory die with the process. Flush the provider when the service stops.
- Tail sampling needs all spans of a trace in one collector. With several, the first row uses the `loadbalancing` exporter with `traceID` as its key, and the second row decides.
- A trace of a document takes seconds. `decision_wait` must be longer than this, or it is decided on half of the trace.
- In Loki, IDs belong into the line or into structured metadata. Labels are for things with ten values, and not with a million.

## M8: alerts

- At 14.4 times, a budget for 28 days is gone in less than two days. At 6 times, in less than five.
- For the fast alert, the threshold is `14.4 × 0.005 = 7.2%` bad searches, over one hour *and* over five minutes.
- When everything fails, one hour of good history delays the alarm. How long? Calculate it with 20 searches per second, and then compare with your experiment.
- A long `for:` on top of this only makes it later. The two windows already do this job.
- 0 ÷ 0 is `NaN`, and `NaN > 0.072` is false. The alert is silent. This is right for "nobody searches", and wrong for "nobody can". `absent()` or a check from outside catches the second one.
- `histogram_quantile` is not needed here. "Slower than 500 ms" is `count` minus the bucket `le="0.5"`.
- Failed requests are often very fast. Do not count one as good because it was quick.

## M9: chaos and disaster

- kind has no metrics server, and an HPA without it knows nothing. In kind, it needs `--kubelet-insecure-tls`.
- Failed requests during a deployment: Kubernetes sends SIGTERM and removes the address *at the same time*. For a moment, the gateway still sends requests. `preStop` with a `sleep` of some seconds closes this hole. `terminationGracePeriodSeconds` must be longer than both together.
- `maxUnavailable: 0` and a readiness that is honest do the other half.
- Slow is worse than dead: 300 ms more for each call to OpenSearch, with the same number of connections, means fewer searches per second. Without a limit, the line in front grows.
- After a lost event log, Debezium has lost its position, too. It takes a new snapshot. A snapshot contains what exists, and not what was *deleted* in the meantime. So a new index is the safest way.
- After restoring an old backup, the index has higher revisions than the database. It refuses the "old" truth. Build a new index, and do not try to repair.
- The clock for RTO starts when it breaks, and not when you begin to type.

## M10: infrastructure as code

- `terraform.tfstate` contains client secrets in plain text. Add it to `.gitignore` before the first `apply`.
- One owner for each thing. If Helm creates a topic and Terraform, too, you will see a "change" every day.
- Expand and contract: add a column, write both, switch reading, remove. Four deployments, and each one can go back.
- `helm rollback` does not roll back a database. If your migration only added something, this is no problem.
- The slowest part of the pipeline is probably the image with the model. Put the model into its own layer, before the code.

## Finding a bug

| You see | Look at |
|---------|---------|
| Everything is `401` | `iss` and `aud` of the token, compared with your configuration, character by character |
| Documents stay `processing` | In this order: job, passages, `revision`, topic, lag of the group, `index_state` |
| The same document is indexed for ever | Is `index_state` in the publication? |
| A change of readers never arrives | External version: is it `version` or `revision`? |
| A deleted document comes back | An old event after 60 seconds, or a copy that ran at the same time |
| Every search is `degraded` | Time of the embedder with a CPU limit, against 150 ms |
| Semantic search is bad for everything | Pooling, normalization, prefix, and the same model for texts and questions |
| Hybrid is worse than semantic | Stop words, and one bad list with a "best" result |
| Some people get only two results | The filter comes after the search and not in it |
| The trace ends in the API | Header of httpx, `traceparent` in the row, sampler |
| No alert, although all is broken | `NaN`, or the numbers are missing completely |
| PostgreSQL's disk is full | `pg_replication_slots`: who has stopped reading? |

---

← [Milestones](milestones.md) · [Rubric](rubric.md) →
