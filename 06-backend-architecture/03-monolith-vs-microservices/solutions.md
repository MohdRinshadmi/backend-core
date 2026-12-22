# Monolith vs Microservices — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Importing another module's inner file, reading another module's table, and a cycle between modules.

**2.** 0.999⁴ ≈ 99.6%, so about 173 minutes.

**3.** Only the encoder. The other two can be solved within one program, and better.

## B. Build

**4.** Add `allowed: Record<string, string[]>` and report any import between modules that is not listed. The architecture is then a small, readable table.

**5.** Call `customers.namesByIds(ids)` on the public face, or keep a copy of the name in `orders`, updated by events.

**6.** Public face first. Then events through an outbox. Then the new service consumes them in parallel without sending. Compare, switch, delete the old code.

**7.** One image with two start commands, `node dist/api.js` and `node dist/worker.js`. Both share modules, and each scales on its own.

## C. Reason

**8.** The border runs through data that belongs together. Merge the parts, or let the order service keep the copies it needs.

**9.** The rules are tied to every service. Put them into one service or module that answers the question "what does this cost?"

**10.** No. A stateless monolith in many copies does that too. The database is the usual limit, and splitting code does not remove it.
