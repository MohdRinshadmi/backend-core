# ClinicBook — Rubric

> Grade yourself honestly. A level counts only if everything in its cell is true.

**Works** is a good course project. **Production-ready** is what a team would merge, and it includes the whole [baseline](../BASELINE.md). **Excellent** is what makes an interviewer ask more.

| Area | Works | Production-ready | Excellent |
|------|-------|------------------|-----------|
| **Functional correctness** | Booking, moving and cancelling work. Slots follow the schedule | All acceptance tests pass, including clock changes and overlaps | You found a case that the tests miss, and added a test for it |
| **Code quality** | Readable, split by feature | `mypy --strict` and Ruff without warnings. Routes are thin, and there is one configuration object | Slot calculation and permissions are pure and could move to another project unchanged |
| **Architecture** | API and worker are separate processes | At least two ADRs with alternatives. Jobs and data share one transaction | You can say what breaks first at 10× the load, and what you would change |
| **Security** | Hashed passwords, checked tokens, roles | Rotation with reuse detection, `404` for foreign data, login limits that hold in parallel, a threat model | The permission matrix is generated from one source for code, tests and documentation |
| **Reliability** | One winner for one slot | The database guarantees it. Idempotent retries, timeouts everywhere, graceful shutdown, no lost reminder after `docker kill` | You ran the suite while restarting PostgreSQL, and wrote down what happened |
| **Performance** | Lists are paginated | Targets reached with 100,000 appointments. Plans and k6 results are in `docs/` | You removed the first bottleneck, with numbers before and after |
| **Testing** | Unit tests for slots, API tests for the main paths | Races tested against a real PostgreSQL. Tests are independent and run in parallel | Property-based tests for the slot calculation over all time zones |
| **Observability** | Structured logs with request IDs | RED and domain metrics, a dashboard, no personal data in logs | An alert for late reminders that you triggered on purpose |
| **Deployment readiness** | Starts with Docker Compose | Small non-root image, CI under 10 min with all checks, migrations as a separate step | A deploy under load without a failed request, shown in a k6 report |

## Reviewed by reading, not by a test

- [ ] ADR: how overlapping bookings are prevented
- [ ] ADR: short access tokens with refresh, against server-side sessions
- [ ] ADR: job queue in PostgreSQL, and why not `BackgroundTasks`
- [ ] `docs/explain/`: three queries, before and after
- [ ] `docs/threat-model.md`: every threat has a control and a test
- [ ] CI configuration: `pip-audit`, Trivy and gitleaks really fail the build
- [ ] Image size and `docker history` without secrets

---

← [Hints](hints.md) · [Interview guide](interview.md) →
