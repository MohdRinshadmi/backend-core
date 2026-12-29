# Testing Strategy — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Unit tests rarely catch wiring, contract or flow bugs, because they do not run the database, the other service or the full journey. 45% of the bugs are of those kinds.

**2.** Each end-to-end test is flaky 0.5% of the time. With 140 of them, the chance that at least one fails is 1 − 0.995^140, about 50%.

**3.** It only checked that `lineTotal` ran twice and then `tax` ran once. The bug was inside `lineTotal`, which still ran in the same order.

## B. Build

**4.** It catches a little more (394 bugs, 99%, against 389) and points at fewer files when red (4.6 against 6.1), because integration tests catch wiring bugs early. It costs a minute more (3.5 min) and is red for nothing a bit more often (9.8%). Still far better than the cone. In backends where most bugs are wiring bugs, the trophy usually wins.

**5.** Add `performance` to `kinds` with catch rates of zero for all three levels. All three suites miss those bugs. You need load tests (Module 07 Topic 01) for them.

**6.** A case like three items at 0.12: subtotal 0.36, tax 0.07, total 0.43. Rounding tax per line would give 0.42.

**7.** Unit: token generation and expiry rules, password rules. Integration: storing and consuming the token in the database, single use, the email job queued. API: the endpoints' responses, rate limiting. One end-to-end test: request a reset, follow the link, log in with the new password.

## C. Reason

**8.** At what the tests assert: coverage counts lines that ran, not lines that were checked (Topic 10). Look at where the bugs come from: probably wiring, contracts or data that the tests do not exercise.

**9.** The mock returns what the developer believes the database does. Wrong SQL, missing indexes, constraint violations, transactions and migrations go untested (Topics 03 and 04).

**10.** A handful: one per critical journey (sign up, log in, pay), run on every deploy. The rest is checked lower down.
