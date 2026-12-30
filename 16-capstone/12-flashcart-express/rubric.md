# FlashCart — Rubric

> Grade yourself honestly. A level counts only if everything in its cell is true.

**Works** is a good course project. **Production-ready** is what a team would merge, and it includes the whole [baseline](../BASELINE.md) with [section 11 for advanced projects](../BASELINE.md#11-advanced-projects-only). **Excellent** is what makes an interviewer ask more.

| Area | Works | Production-ready | Excellent |
|------|-------|------------------|-----------|
| **Functional correctness** | A sale runs from ticket to shipment | All acceptance tests pass, including the ones with commands | You found an order of events that breaks your books and that the tests do not have, and added it |
| **Code quality** | Five services, shared packages, strict types | The saga is a pure function with every cell tested. No service imports another one | A sixth service that reads `flashcart.orders` needs no change anywhere else |
| **Architecture** | Commands and replies over topics | One truth for each kind of data, one conductor, ADRs with numbers | You can defend one service instead of five, with your own measurements |
| **Security** | Tokens are checked, limits exist | Signed tokens inside, a user for each database, tested network policies, nothing personal in topics' dead letters or logs | A written idea against bots, with what it costs honest people |
| **Reliability** | A crash loses no order | Redis, Redpanda and every service were killed during a load, and the books agree. The difference between goods and money is a metric | A script that kills something at a random moment, 100 times, and closes the books after each one |
| **Performance** | Some hundred orders per second | All targets reached, the curve with and without shedding | You know the first three limits, and moved the first one |
| **Testing** | Unit and integration tests | Contract tests stop a breaking change, a written strategy with levels and times | Random orders of events for the saga (property tests), with the smallest failing example |
| **Observability** | Logs, metrics, traces | One trace over five services, two alerts with tests, a dashboard for the sale | A person who does not know the code explains the last sale from the dashboard alone |
| **Deployment readiness** | `make up` works | Terraform without changes, zero failed requests in a rollout, HPA seen in both directions | A rollback in the middle of a sale, with messages of both versions in the topics |

## Reviewed by reading, not by a test

- [ ] ADR: five services, or one
- [ ] ADR: row lock, Redis, and why both, with numbers
- [ ] ADR: parts of the counter, with one Redis and with three
- [ ] ADR: orchestration against choreography
- [ ] ADR: what the shop does when the bank is down
- [ ] ADR: a fair line
- [ ] The table of the saga: every state with every event
- [ ] The table of all calls: time limit, attempts, and what happens then
- [ ] Three Pact contracts, and a pull request that they stopped
- [ ] `docs/testing-strategy.md`: which risk is caught where
- [ ] `docs/perf/`: the curve, the HPA, the hot key before and after
- [ ] `docs/perf/capacity.md`: what is full first, second and third
- [ ] Four chaos experiments, each with hypothesis, steady state, limits and a stop condition
- [ ] `docs/dr/`: the loss of Redpanda, with RTO and RPO
- [ ] Runbooks: bank down, lag, dead letters, goods and money do not agree
- [ ] `docs/incidents/`: a postmortem without blame

---

← [Hints](hints.md) · [Interview guide](interview.md) →
