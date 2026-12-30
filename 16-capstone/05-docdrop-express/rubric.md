# DocDrop — Rubric

> Grade yourself honestly. A level counts only if everything in its cell is true.

**Works** is a good course project. **Production-ready** is what a team would merge, and it includes the whole [baseline](../BASELINE.md). **Excellent** is what makes an interviewer ask more.

| Area | Works | Production-ready | Excellent |
|------|-------|------------------|-----------|
| **Functional correctness** | Upload, download, folders and links work | All acceptance tests pass, including breaks and parallel requests | You found a case that the tests miss, and added a test for it |
| **Code quality** | Readable, split by feature | Strict types, type-aware lint without warnings. Only one module knows S3, and one knows roles | The splitter for parts and the range parser are pure and tested alone |
| **Architecture** | API and worker are separate processes | Both ways of uploading share their rules, own download origin, ADRs for the main decisions | You replaced the storage by another S3 product without changing code |
| **Security** | Type from the content, private bucket, foreign files give `404` | Two origins, limits while unpacking, signed links with a purpose, a threat model with tests | You built two hostile files that the tests do not have, and your service survives them |
| **Reliability** | An upload can be repeated | It continues after breaks, restarts and on another instance. Killed workers lose nothing | A check proves that quota, rows and objects agree after an hour of chaos |
| **Performance** | Streams instead of buffers | All targets reached, results in `docs/perf/`, plan of the role check in `docs/explain/` | You know how many uploads one instance can take, and what limits it |
| **Testing** | Unit tests for ranges, names and roles | API tests with Supertest, integration tests with real PostgreSQL, Redis and storage | Property tests: any split of the bytes gives the same file |
| **Observability** | Structured logs with request IDs | Age of the oldest file in `processing`, running downloads and lag on a dashboard with alerts | One upload can be followed from the first request to the thumbnail |
| **Deployment readiness** | Starts with Docker Compose | A restart during uploads and downloads that clients survive. CI under 10 min | A restore of database and storage, tried and written down |

## Reviewed by reading, not by a test

- [ ] ADR: own tus server, against a library
- [ ] ADR: downloads through the service, against signed addresses of the storage
- [ ] ADR: counters for the quota, and the order of locks
- [ ] ADR: roles in a table with a recursive query, against OpenFGA or SpiceDB
- [ ] `docs/threat-model.md`: hostile files, leaked links, foreign folders
- [ ] `docs/explain/`: the role check, 10 folders deep
- [ ] The life of a byte: every event that reserves, uses or frees it
- [ ] Limits of the worker's container: memory, user, network

---

← [Hints](hints.md) · [Interview guide](interview.md) →
