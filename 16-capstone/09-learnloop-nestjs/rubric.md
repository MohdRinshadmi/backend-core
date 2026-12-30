# LearnLoop — Rubric

> Grade yourself honestly. A level counts only if everything in its cell is true.

**Works** is a good course project. **Production-ready** is what a team would merge, and it includes the whole [baseline](../BASELINE.md). **Excellent** is what makes an interviewer ask more.

| Area | Works | Production-ready | Excellent |
|------|-------|------------------|-----------|
| **Functional correctness** | A video can be uploaded, processed and watched | All acceptance tests pass, including the ones with commands for the worker, the storage and Redis | You found a file that breaks your pipeline and that the tests do not have, and added it |
| **Code quality** | Readable, split by module | Strict types, type-aware lint without warnings. Rules of the workflow and ranges as pure functions | A seventh step, for example subtitles, needs one new file and one new line |
| **Architecture** | The API never touches the bytes | The state is in PostgreSQL. All queues can be deleted without losing a video. ADRs for the main decisions | You compared your solution with a workflow engine, and know the point where you would change |
| **Security** | Private buckets, signed addresses | FFmpeg without rights and network, a list of formats, signatures checked before the cache, a threat model with tests | You fed the workers with files from a fuzzer for an hour |
| **Reliability** | A worker can be restarted | Nothing lost or done twice after a kill, a pause, a full disk, or a storage that is away for an hour | A table with each failure, who notices it and when, measured and not guessed |
| **Performance** | Segments come from the cache | All targets reached, results in `docs/perf/`, plans in `docs/explain/` | The curve of progress before and after write-behind, with transactions per second |
| **Testing** | Unit tests for the workflow and the ranges | Integration tests with real services. A test that ends a worker in the middle | Property tests: any order of messages gives the same video, any order of reports the same progress |
| **Observability** | Logs with video, step and attempt | Age of the oldest step, dead letters, hit rate, delay of the flush, alerts | One video can be followed from the click to `publish` with one ID, within a minute |
| **Deployment readiness** | Starts with Docker Compose | A deployment under load without a lost step or a failed request | Video workers grow and shrink with the work that waits |

## Reviewed by reading, not by a test

- [ ] ADR: what the idempotency interceptor stores
- [ ] ADR: a table and messages, against a workflow engine
- [ ] ADR: how you wait between two attempts
- [ ] ADR: signed addresses, against cookies, against asking the API
- [ ] ADR: write-behind, with the seconds that can get lost
- [ ] ADR: three ways for the coupon, with measurements
- [ ] FFmpeg is started in one place, with a list of arguments
- [ ] The policy for `consumer-timeout`, with a reason for its number
- [ ] The lifecycle rule for uploads that nobody finished
- [ ] The late result of a paused worker is refused, with a test
- [ ] The runbooks "videos do not get ready" and "RabbitMQ lost its data"
- [ ] `docs/threat-model.md`: files from strangers, shared links, messages, the operator key

---

← [Hints](hints.md) · [Interview guide](interview.md) →
