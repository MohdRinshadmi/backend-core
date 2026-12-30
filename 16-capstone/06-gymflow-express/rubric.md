# GymFlow — Rubric

> Grade yourself honestly. A level counts only if everything in its cell is true.

**Works** is a good course project. **Production-ready** is what a team would merge, and it includes the whole [baseline](../BASELINE.md). **Excellent** is what makes an interviewer ask more.

| Area | Works | Production-ready | Excellent |
|------|-------|------------------|-----------|
| **Functional correctness** | Members can buy, book and check in | All acceptance tests pass with three workers, including catching up | You found a case that the tests miss, and added a test for it |
| **Code quality** | Readable, split by feature | Strict types, type-aware lint without warnings. Calendar, states and flag rules are pure | Nothing in `billing/` reads the clock, and lint checks it |
| **Architecture** | API and worker are separate processes | Only one file knows FakePay, one function decides who may enter, one fills places. ADRs for the main decisions | You replaced the provider by another one with a new contract, in one file |
| **Security** | Sessions with new IDs, CSRF token, second factor | Both time limits, exact CORS, nonce-based CSP, encrypted TOTP secrets, a threat model with tests | Your attack page shows each protection, and what is left when it is missing |
| **Reliability** | A failed payment is tried again | No double charge and no gap after `SIGKILL`, timeouts, lost and repeated events | A test kills workers at random for an hour, and the check of the money finds no difference |
| **Performance** | Indexes for all lists | All targets reached, results in `docs/perf/`, plan of the due query in `docs/explain/` | You know how many renewals per minute are possible, and what limits it |
| **Testing** | Unit tests for calendar, states and flags | API tests with Supertest, integration tests with real PostgreSQL and Redis | Property tests: any order of events and any crash gives one invoice per period |
| **Observability** | Structured logs with request IDs | Age of the oldest due subscription and of undecided payments on a dashboard with alerts | One payment can be followed from the due date to the webhook with a single ID |
| **Deployment readiness** | Starts with Docker Compose | A restart that signs nobody out. CI under 10 min. A feature that was merged in parts and turned on later | A flag was removed again, with the old way and its columns |

## Reviewed by reading, not by a test

- [ ] ADR: sessions for the browser, against tokens, with "sign out" for both
- [ ] ADR: `express-session`, against your own store
- [ ] ADR: TOTP against passkeys, and what happens after a lost phone
- [ ] ADR: polling the database, against a scheduler
- [ ] ADR: catching up on missed runs, or skipping them, for each job
- [ ] ADR: locking the class, against `SERIALIZABLE`
- [ ] ADR: own flags, against OpenFeature with a provider
- [ ] The documented order of the middleware, and of the locks
- [ ] `docs/threat-model.md`: foreign websites, stolen sessions, forged events, copied codes
- [ ] `docs/explain/`: finding due subscriptions among 200,000
- [ ] The history of `main`: "waitlist v2" in at least three small pull requests, with the flag off

---

← [Hints](hints.md) · [Interview guide](interview.md) →
