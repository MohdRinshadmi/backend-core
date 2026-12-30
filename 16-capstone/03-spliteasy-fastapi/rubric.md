# SplitEasy — Rubric

> Grade yourself honestly. A level counts only if everything in its cell is true.

**Works** is a good course project. **Production-ready** is what a team would merge, and it includes the whole [baseline](../BASELINE.md). **Excellent** is what makes an interviewer ask more.

| Area | Works | Production-ready | Excellent |
|------|-------|------------------|-----------|
| **Functional correctness** | Splits, balances and cash work | All acceptance tests pass, including early, repeated and lost webhooks | You found a case that the tests miss, and added a test for it |
| **Code quality** | Readable, split by feature | `mypy --strict` and Ruff without warnings. The domain imports no framework | A test in CI fails when the domain imports something from outside |
| **Architecture** | API and worker are separate processes | Provider behind a port with two adapters that pass the same tests. ADRs for the lock and for the key | You can say what changes with a second provider, and it is only a new adapter |
| **Security** | Members only, signatures checked | Append-only role, secret rotation practised, signed links, a threat model | The latest audit hashes are stored outside, and you showed that a cut-off log is found |
| **Reliability** | No double payment when the client retries | Killed at any step, a payment continues. The database refuses unbalanced entries | You tested every arrow and every missing arrow of the state machine automatically |
| **Performance** | Balances are not calculated from all entries | All targets reached, results in `docs/perf/`. Exports in constant memory | You measured what the lock per group costs, and where it would hurt |
| **Testing** | Unit tests with tables for splits | Properties, a state machine test, 90% branch coverage and 80% mutation score for the domain | You can tell of a real mistake that only a property or a mutant found |
| **Observability** | Structured logs with request IDs | Pending age, webhook results and the nightly check on a dashboard with alerts | One request can be followed from the app through the provider to the webhook |
| **Deployment readiness** | Starts with Docker Compose | Restore tested in CI with a consistency check. CI under 10 min | A restore by somebody else, only with your runbook, with the measured time |

## Reviewed by reading, not by a test

- [ ] ADR: lock per group, against atomic updates or serializable transactions
- [ ] ADR: what the idempotency key guarantees, and the three steps of a card payment
- [ ] ADR: PostgreSQL as the job queue
- [ ] `docs/testing.md`: which risk is covered where, run times, and the explained mutants
- [ ] Notes about your bisect: command, steps, the commit it found
- [ ] CI log with the restore, and the measured times
- [ ] `docs/threat-model.md`: forged webhooks, shared links, administrators with full access

---

← [Hints](hints.md) · [Interview guide](interview.md) →
