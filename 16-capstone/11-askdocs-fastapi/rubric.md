# AskDocs — Rubric

> Grade yourself honestly. A level counts only if everything in its cell is true.

**Works** is a good course project. **Production-ready** is what a team would merge, and it includes the whole [baseline](../BASELINE.md) with [section 11 for advanced projects](../BASELINE.md#11-advanced-projects-only). **Excellent** is what makes an interviewer ask more.

| Area | Works | Production-ready | Excellent |
|------|-------|------------------|-----------|
| **Functional correctness** | Documents are found by words and by meaning | All acceptance tests pass, including the ones with commands | You found a case that the tests do not have, and added it |
| **Code quality** | Four entry points, readable modules | The domain is pure, mypy or pyright is strict, no copied client code | Another developer exchanges the model without touching the API |
| **Architecture** | The index can be built again | One truth, one rule for rights, versions decide and not the order of events. ADRs with numbers | You can say which service you would merge again, and at which size you would split another one |
| **Security** | Tokens are checked, search is filtered | Two checks, `404` without hints, network policies that you tested, a user for each service, no questions in logs or traces | You measured whether answer times tell something about hidden documents |
| **Reliability** | A crash of the indexer loses nothing | Every system was killed once under load. Search goes on without the embedder. The nightly comparison finds no difference | The comparison repairs what it finds, and counts it |
| **Performance** | Search feels fast | All targets reached with the seed data, results in `docs/perf/` | You know the first part that is full, and what the next copy of it costs |
| **Relevance** | Hybrid is better than words | nDCG@10 ≥ 0.80, a table of experiments, a check in the CI | A second judged set, and an honest list of what still fails |
| **Observability** | Logs, metrics and traces exist | One trace through four services, an SLO with two alerts and tests for the rules, runbooks | Somebody else found a hidden delay in under five minutes |
| **Deployment readiness** | `make up` works on your machine | Terraform without changes, probes with reasons, limits from measurements, an HPA that you saw moving, zero failed requests | A rollback under load, after a migration |

## Reviewed by reading, not by a test

- [ ] ADR: four services
- [ ] ADR: jobs in PostgreSQL, events in Redpanda
- [ ] ADR: an event as a hint, against an event with everything
- [ ] ADR: OpenSearch against pgvector
- [ ] ADR: the model, with size, speed and relevance
- [ ] ADR: which data may be wrong, how long, and in which direction
- [ ] ADR: the SLO, and what happens when the budget is gone
- [ ] The threat model has the search, the wiki and the model file
- [ ] `docs/perf/`: load, HPA, cost of tracing, relevance
- [ ] `docs/dr/`: RTO and RPO as measured numbers, with and without saved vectors
- [ ] `docs/incidents/`: a postmortem without blame, with actions that were done
- [ ] Three chaos experiments, each with hypothesis, steady state, limits and a stop condition
- [ ] Runbooks: search is slow, budget burns, replication slot grows, dead letters
- [ ] No secret in Git, also not in a Terraform state

---

← [Hints](hints.md) · [Interview guide](interview.md) →
