# HireHub — Rubric

> Grade yourself honestly. A level counts only if everything in its cell is true.

**Works** is a good course project. **Production-ready** is what a team would merge, and it includes the whole [baseline](../BASELINE.md). **Excellent** is what makes an interviewer ask more.

| Area | Works | Production-ready | Excellent |
|------|-------|------------------|-----------|
| **Functional correctness** | People can sign in, search, apply and decide | All acceptance tests pass, including the ones that stop and kill things | You found a case that the tests miss, and added a test for it |
| **Code quality** | Readable, split by module | Strict types, type-aware lint without warnings, a pure policy and a pure domain | A new action needs one line in the policy, one decorator, and no other change |
| **Architecture** | Five modules with three layers | Walls checked in CI, no foreign tables, ADRs for the main decisions | You moved one module into its own process as an experiment, and wrote down what it cost |
| **Security** | Tokens checked, `404` for foreign things | ID tokens and foreign audiences refused, the complete table tested, a threat model with tests | You attacked your own service with a second realm, and wrote down what you found |
| **Reliability** | Events survive a restart | Nothing lost or doubled after `SIGKILL`, search and mail may be down, replay works | A nightly comparison of both databases that has found nothing for a week under load |
| **Performance** | Indexes for all lists | All targets reached, results in `docs/perf/`, plans in `docs/explain/` | You know the number of searches per second at which OpenSearch gives up |
| **Testing** | Unit tests for policy and domain | API tests, integration tests with real services, relevance as a test in CI | Property tests: policy in TypeScript and in SQL agree for random data |
| **Observability** | Structured logs with request IDs | Age of the outbox, time to the index, errors with release in GlitchTip, alerts | One request can be followed from the API through the outbox to the index |
| **Deployment readiness** | Starts with Docker Compose | A change of the schema under load without a failed request. CI under 10 min | You tried the way back in the middle of the change |

## Reviewed by reading, not by a test

- [ ] ADR: modular monolith, and when a module would leave it
- [ ] ADR: checking tokens yourself, against asking Keycloak
- [ ] ADR: accounts by issuer and subject, never by email
- [ ] ADR: own policy, against OPA, Cedar or CASL
- [ ] ADR: outbox and polling, against sending directly or reading the log of the database
- [ ] ADR: OpenSearch, against the search of PostgreSQL
- [ ] ADR: the way back for each step of the migration
- [ ] `CODEOWNERS`, the template for pull requests, and pull requests with fewer than 400 changed lines
- [ ] The history of `main`: at least four small pull requests for `salary_range`
- [ ] The table with the numbers for relevance, step by step
- [ ] Sign-in through the second realm, with a screenshot or a short text
- [ ] `docs/threat-model.md`: tokens, foreign companies, personal data in copies

---

← [Hints](hints.md) · [Interview guide](interview.md) →
