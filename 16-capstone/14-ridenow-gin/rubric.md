# RideNow — Rubric

> Grade yourself honestly. A level counts only if everything in its cell is true.

**Works** is a good course project. **Production-ready** is what a team would merge, and it includes the whole [baseline](../BASELINE.md) with [section 11 for advanced projects](../BASELINE.md#11-advanced-projects-only). **Excellent** is what makes an interviewer ask more.

| Area | Works | Production-ready | Excellent |
|------|-------|------------------|-----------|
| **Functional correctness** | A ride goes from request to receipt | All acceptance tests pass, including the ones with commands | You found a race that the tests do not have, and added it |
| **Code quality** | Five services, generated code, `gofmt` | `-race` is clean, every goroutine has an end, the ring is a package without network | A new service that reads the events needs no change anywhere else |
| **Architecture** | REST outside, gRPC inside, events for the rest | A written choice for each kind of data when the network is cut, with measured numbers | A plan for two regions, with what would become harder |
| **Security** | Tokens are checked, tickets work once | Roles, rounded positions, nothing private in events, traces and logs, tested network policies | You tried to find out where a driver lives with many searches, and wrote down how hard it is |
| **Reliability** | A dead pod loses no ride | Shard cut off, shard dead, PostgreSQL away, half of the edge gone: each one was tried under load | A script that breaks something at random for one hour, and the laws stay at 0 |
| **Performance** | 500 drivers | 5,000 drivers, all targets reached, HPA in both directions | You know the first three limits, and moved the first one |
| **Testing** | Unit and integration tests | Tests for races, for the ring with numbers, and one complete journey in the CI | A simulation of a whole evening with a fixed seed, in some seconds |
| **Observability** | Logs, metrics, traces | From the alert to one bad ride in two minutes. The SLI knows if there was a free driver | A person who does not know the code finds the fault from envelope number 2 |
| **Deployment readiness** | `make up` works | A rollout with open connections costs no request. Terraform without changes. A restore was measured | Shards are added and removed without a hand on the keyboard |

## Reviewed by reading, not by a test

- [ ] ADR: gRPC inside, REST outside
- [ ] ADR: tickets, and not tokens in the URL
- [ ] ADR: size of the cells, with a calculation
- [ ] ADR: Redis for positions, PostgreSQL for rides, with numbers
- [ ] ADR: one offer after the other, or several at once
- [ ] ADR: what we give up for each kind of data when the network is cut
- [ ] ADR: which metric scales which service
- [ ] The chart of the ring: virtual nodes, balance, movement
- [ ] The table of states of a ride
- [ ] `docs/perf/`: `make friday`, one pod alone, the timeline of the HPA, memory for each connection
- [ ] Four chaos experiments, each with hypothesis, steady state, limits and a stop condition
- [ ] `docs/dr/`: the restore, with measured RPO and RTO
- [ ] Runbooks for all alerts, with the link in the alert
- [ ] `docs/incidents/`: a game day with roles and times, and a postmortem without blame

---

← [Hints](hints.md) · [Interview guide](interview.md) →
