# ParcelTrack — Rubric

> Grade yourself honestly. A level counts only if everything in its cell is true.

**Works** is a good course project. **Production-ready** is what a team would merge, and it includes the whole [baseline](../BASELINE.md). **Excellent** is what makes an interviewer ask more.

| Area | Works | Production-ready | Excellent |
|------|-------|------------------|-----------|
| **Functional correctness** | Parcels, scans, keys and webhooks work | All acceptance tests pass, including late scans and pages during writes | You found a case that the tests miss, and added a test for it |
| **Code quality** | Readable, split by feature | Strict types, type-aware lint without warnings. Services know no `req` and `res` | A route without a declared scope does not compile |
| **Architecture** | API and worker are separate processes | One service layer for both versions, deliveries as an outbox, ADRs for the main decisions | You can delete all data in Redis during a load test, and show that nothing is lost |
| **Security** | Hashed keys, scopes, private addresses refused | Address check in the connection, encrypted secrets, rotation of both, a threat model | You wrote your own DNS rebinding test, and it fails against a simple check |
| **Reliability** | Failed webhooks are repeated | The schedule outlasts an hour, dead letters can be replayed, one slow shop slows nobody | Worker killed, Redis emptied and API restarted under load, with written results |
| **Performance** | Cursors instead of `OFFSET` | All targets reached, results in `docs/perf/`, query plans in `docs/explain/` | You found the number of streams at which one process gives up, and know the reason |
| **Testing** | Unit tests for status, bucket and cursor | API tests with Supertest, integration tests with real PostgreSQL and Redis, fixed v1 responses | Property tests: any order of the same scans gives the same status |
| **Observability** | Structured logs with request IDs | Age of the oldest delivery, open streams and lag on a dashboard with alerts | One scan can be followed from the request to the shop's answer |
| **Deployment readiness** | Starts with Docker Compose | A restart under load without a failed request. CI under 10 min | Release notes and version come from the commits, and a breaking change stops the release |

## Reviewed by reading, not by a test

- [ ] ADR: API keys as a fast hash, webhook secrets encrypted
- [ ] ADR: version in the path, and the plan for turning v1 off
- [ ] ADR: what happens to each feature when Redis is down
- [ ] ADR: at-least-once delivery, and what the shop has to do
- [ ] `docs/explain/`: list queries with 1,000,000 events, before and after the index
- [ ] The documented order of the middleware, and why it is this one
- [ ] The migration guide for the shops
- [ ] `docs/threat-model.md`: leaked keys, webhook addresses, public links

---

← [Hints](hints.md) · [Interview guide](interview.md) →
