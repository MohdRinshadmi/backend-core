# DeskFlow — Rubric

> Grade yourself honestly. A level counts only if everything in its cell is true.

**Works** is a good course project. **Production-ready** is what a team would merge, and it includes the whole [baseline](../BASELINE.md). **Excellent** is what makes an interviewer ask more.

| Area | Works | Production-ready | Excellent |
|------|-------|------------------|-----------|
| **Functional correctness** | Two tenants can work with tickets at the same time | All acceptance tests pass, including the ones with `BASE_URL_2`, `PSQL_CMD` and `REDIS_FLUSH_CMD` | You found a case that the tests miss, and added a test for it |
| **Code quality** | Readable, split by module | Strict types, type-aware lint without warnings, office hours and clocks as pure functions | No function outside of `platform/` has a parameter for the tenant |
| **Architecture** | REST and GraphQL use the same services | One way to the database, one check of tokens for all doors, ADRs for the main decisions | You moved one tenant to a database of its own as an experiment, and wrote down what it cost |
| **Security** | Foreign IDs give `404` | Row-level security for every table, checked in CI. Composite keys, clean HTML, a threat model with tests | Somebody else tried for an hour to read foreign data, and wrote down what they tried |
| **Reliability** | Timers survive a restart | Nothing lost or doubled after a kill, a flush of Redis, or a broken identity provider | You stopped each part once under load, and know what users see |
| **Performance** | Indexes start with the tenant | All targets reached, 4 queries for the screen, results in `docs/perf/`, plans in `docs/explain/` | The graph of fairness before and after, and the price of row-level security as a number |
| **Testing** | Unit tests for clocks and mapping | Each test has its own tenant. The matrix comes from the routes. Integration tests with real services | Property tests for office hours, and one that sends random requests as two tenants |
| **Observability** | Structured logs with request ID and tenant | Delay of timers, waiting items, reasons for closed sockets, alerts, no tenant in labels | You can name the loudest tenant of the last hour within a minute |
| **Deployment readiness** | Starts with Docker Compose | A deployment under load without a failed request, and sockets that come back spread over time | Export and deletion of one tenant, tried with the largest one |

## Reviewed by reading, not by a test

- [ ] ADR: one table for all tenants, against one schema or one database for each
- [ ] ADR: checks in the code *and* in the database
- [ ] ADR: one realm per tenant
- [ ] ADR: how fast a deactivation counts
- [ ] ADR: GraphQL for reading, REST for commands
- [ ] ADR: WebSockets, against server-sent events
- [ ] ADR: alarms *and* a sweep
- [ ] ADR: own turns, against priorities and paid products
- [ ] The rule that only one file imports the pool of the database
- [ ] The limit for data that waits for a slow WebSocket client, with a test that reads `bufferedAmount`
- [ ] Sign-in through SAML, with a screenshot or a short text
- [ ] The guides for customers: connecting a login, connecting a directory
- [ ] The runbook "a customer says that they see foreign data"
- [ ] `docs/threat-model.md`: evil identity providers, messages in HTML, service tokens, the back office

---

← [Hints](hints.md) · [Interview guide](interview.md) →
