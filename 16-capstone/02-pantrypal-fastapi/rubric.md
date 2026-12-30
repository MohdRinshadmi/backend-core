# PantryPal — Rubric

> Grade yourself honestly. A level counts only if everything in its cell is true.

**Works** is a good course project. **Production-ready** is what a team would merge, and it includes the whole [baseline](../BASELINE.md). **Excellent** is what makes an interviewer ask more.

| Area | Works | Production-ready | Excellent |
|------|-------|------------------|-----------|
| **Functional correctness** | Recipes, photos, search and the grocery list work | All acceptance tests pass, including races, orientation and strange import pages | You found a case that the tests miss, and added a test for it |
| **Code quality** | Readable, split by feature | `mypy --strict` and Ruff without warnings. Picture processing and the address check are pure functions | A lint rule or test stops anybody from fetching foreign addresses elsewhere |
| **Architecture** | API and worker are separate processes | At least three ADRs with alternatives. For every crash you can say what remains | You can say when you would move search to its own system, with a number |
| **Security** | Types and sizes are checked | SSRF closed at connection level, bombs refused by header, no metadata in variants, a threat model | The fetching code runs in its own container without access to internal networks |
| **Reliability** | A broken picture does not stop the worker | Works without Redis. Jobs survive `docker kill`. Timeouts everywhere | You ran the suite while restarting Redis and the storage, and wrote down what happened |
| **Performance** | Search uses an index | All targets reached with 100,000 recipes, with results in `docs/perf/` | You removed the first bottleneck, with numbers before and after |
| **Testing** | Unit tests for pictures and addresses | Real PostgreSQL, Redis and storage in integration tests. The cache race has its own test | Fuzzing or property-based tests for the upload parser or the merge patch |
| **Observability** | Structured logs with request IDs | Hit ratio, loads, queue age and picture time on a dashboard. No personal data in logs | An alert for the oldest waiting picture that you triggered on purpose |
| **Deployment readiness** | Starts with Docker Compose | Small non-root image, worker with a memory limit, CI under 10 min with all checks | Read-only file systems, and an updated Pillow within a day of a security release |

## Reviewed by reading, not by a test

- [ ] ADR: Redis or Memcached, and what is cached for how long
- [ ] ADR: queue in PostgreSQL, and why neither `BackgroundTasks` nor the cache's Redis
- [ ] ADR: search in PostgreSQL, and at which point it stops being enough
- [ ] `docs/explain/`: `ILIKE` against full text, for a rare and a frequent word
- [ ] `docs/perf/`: hit ratio with the described workload, and the evictions with 64 MB
- [ ] `docs/threat-model.md`: public picture URLs, words of formerly private recipes, one-hour tokens
- [ ] Dashboard JSON in the repository, and a screenshot

---

← [Hints](hints.md) · [Interview guide](interview.md) →
