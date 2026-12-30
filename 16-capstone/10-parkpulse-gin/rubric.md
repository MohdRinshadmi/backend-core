# ParkPulse — Rubric

> Grade yourself honestly. A level counts only if everything in its cell is true.

**Works** is a good course project. **Production-ready** is what a team would merge, and it includes the whole [baseline](../BASELINE.md). **Excellent** is what makes an interviewer ask more.

| Area | Works | Production-ready | Excellent |
|------|-------|------------------|-----------|
| **Functional correctness** | Readings arrive, numbers change, spots can be reserved | All acceptance tests pass, including the ones with commands and with a second instance | You found an order of events that breaks your service and that the tests do not have, and added it |
| **Code quality** | Readable packages, errors are handled | No globals, small interfaces where they are used, golangci-lint without warnings, no goroutine without an owner | Another developer adds a new kind of sensor without touching the queue |
| **Architecture** | One binary, clear layers | Gin only in one package. The rules are pure functions. ADRs with numbers | You can say at which load you would add a queue between the services, and what you would lose |
| **Security** | Keys are hashed, input is checked | Keys can be deleted within 5 s, all limits and timeouts are set, no profiler in public, a threat model with tests | A fuzz test (`go test -fuzz`) for the decoder ran for an hour |
| **Reliability** | The service survives a restart of PostgreSQL | No confirmed reading is lost, holds end without a job, a rolling restart breaks nothing | You killed one of two instances at a random moment 100 times, and a script proved that nothing is wrong |
| **Performance** | 1,000 readings per second | All targets reached, results in `docs/perf/`, plans in `docs/explain/` | A profile before and after an improvement, with `benchstat` |
| **Testing** | Unit tests for the rules | Integration tests with a real PostgreSQL, all with `-race`, all parallel | Fake time with `synctest`, no `time.Sleep` in any test, goroutine leaks fail the build |
| **Observability** | Logs and basic metrics | A dashboard with three questions, alerts for symptoms, runbooks, errors with version and request ID | Somebody else found a problem that you had hidden, only with the dashboard |
| **Deployment readiness** | An image that runs | Under 30 MB, no root, no shell, read-only, commit in `/version`, ready only when warm | A deployment under full load with zero failed requests, on video |

## Reviewed by reading, not by a test

- [ ] ADR: the size of the pool, as a formula
- [ ] ADR: when `200` is sent, with three options and their numbers
- [ ] ADR: `unnest` against `COPY`
- [ ] ADR: partitions in PostgreSQL, against a database for time series
- [ ] ADR: numbers in memory with `NOTIFY`, against Redis
- [ ] ADR: how a spot is picked
- [ ] Every `go` statement: who ends it, and who waits for it?
- [ ] Every `context.Background()` has a reason
- [ ] The job for partitions was tested with a fake clock over 60 days
- [ ] `docs/perf/capacity.md` names the part that is full first at three times the traffic
- [ ] `govulncheck`, Trivy, Renovate and CODEOWNERS are in the repository
- [ ] The dashboard and the alerts come from files

---

← [Hints](hints.md) · [Interview guide](interview.md) →
