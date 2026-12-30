# PayWave — Rubric

> Grade yourself honestly. A level counts only if everything in its cell is true.

**Works** is a good course project. **Production-ready** is what a team would merge, and it includes the whole [baseline](../BASELINE.md) with [section 11 for advanced projects](../BASELINE.md#11-advanced-projects-only). **Excellent** is what makes an interviewer ask more.

| Area | Works | Production-ready | Excellent |
|------|-------|------------------|-----------|
| **Functional correctness** | Deposit, payment and payout work | All acceptance tests pass, including the ones with commands | fast-check has found a bug that the acceptance tests do not have, and the example is in your repository |
| **Code quality** | Four services, shared libraries, strict types | The rules are pure functions without Nest and without a database, with a mutation score of 85% | A new kind of movement (for example a fee) changes only the domain and the projections |
| **Architecture** | Events are saved, and balances come from them | One truth, copies that can be deleted, ADRs with what each decision costs | You can defend the version *without* event sourcing just as well |
| **Security** | A second factor for large payments | A threat model with a test for each control, mTLS with roles, credentials for one hour, encrypted fields, keys that were changed under load | For each pod, a tested list of what somebody could do from there |
| **Reliability** | A crash loses no payment | Ledger, projector, reconciler and Vault were each killed under load, and the books agree | A script that kills something at a random moment, 100 times, and closes the books after each one |
| **Performance** | Some 50 payments per second | All targets reached, also for one popular wallet | You know what one single order for all events costs, with numbers for two ways |
| **Testing** | Unit and integration tests | Properties and mutation tests for the ledger, a test for the lost event in the projection | Models for the complete way: random payments, payouts, crashes and rebuilds |
| **Observability** | Logs, metrics, traces | One trace up to the projection, two alerts for the budget, one for the books, an audit log | A wrong cent leads from the alarm to the event in five minutes, by somebody else, with your runbook |
| **Deployment readiness** | `make up` works | A bad canary went back by itself. A restore was measured: RPO under 5 min, RTO under 30 min | The restore runs every week in CI, and its time is a chart |

## Reviewed by reading, not by a test

- [ ] `docs/threat-model.md`: data flow with trust boundaries, 15 threats, controls, tests
- [ ] ADR: a confirmation for each payment, and not for 15 minutes
- [ ] ADR: event sourcing, and what it costs
- [ ] ADR: two streams in one transaction, or a saga
- [ ] ADR: how people read their own writes
- [ ] ADR: mTLS in the code, or a mesh
- [ ] ADR: encryption of fields, of the disk, or both
- [ ] ADR: how events change over the years
- [ ] The report of Stryker, with a reason for each survivor
- [ ] The table of personal data: why, where, how long
- [ ] `docs/perf/`: 300 payments per second, one popular wallet, the rebuild, the HPA, requests and limits
- [ ] Three chaos experiments, each with hypothesis, steady state, limits and a stop condition
- [ ] `docs/dr/`: two drills with measured RPO and RTO
- [ ] Runbooks: payments fail, books do not agree, projections are late, the bank says something else, restore
- [ ] `docs/incidents/`: a game day with roles, a timeline, and a postmortem without blame

---

← [Hints](hints.md) · [Interview guide](interview.md) →
