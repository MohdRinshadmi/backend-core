# SplitEasy — Hints

> Read a section only when you are stuck there. Each hint points in a direction. None is a full solution.

## Architecture

- **Two sources of truth are one too many.** The postings are the truth. The stored balance is a copy for speed, so it needs a check that finds a difference.
- **One lock per group** makes most things simple: member checks, balances, debts and the audit chain. Flatmates do not notice it. If you need more than one lock, always take the group first.
- **A lock and a network call do not go together.** If you hold the group's lock while you wait for the provider, its early webhook waits for you, and you wait for it.

## M1: groups

- A dependency with a sub-dependency (`current_user`, then `current_group`) runs once per request, although several others use it.
- FastAPI runs your dependencies before it reports wrong fields in the body, but it reads the body first. So broken JSON can give `400` before `401`. Decide whether this matters to you.
- "Exactly one person per invitation" is one `UPDATE … WHERE used_at IS NULL RETURNING …`.

## M2: money

- Pydantic turns `"1000"` and `true` into integers unless you ask for strict ones.
- With a discriminated union, the error's location contains the chosen type: `split → exact → participants → 0`. The contract wants `split.participants[0]`.
- For percentages, `amount * basis_points // 10000` is the share, and the remainder of the same division is the fraction that was cut off. No decimals are needed.
- A normal `CHECK` sees only one row. For the sum of several rows, look for `CREATE CONSTRAINT TRIGGER … DEFERRABLE INITIALLY DEFERRED`. It runs at commit, when all postings are there.
- `UPDATE accounts SET balance_minor = balance_minor + :x` is safe in parallel. Reading in Python, adding and writing back is not.
- If you update several accounts, do it in a fixed order, or two expenses can wait for each other for ever.
- Everything about time goes in as a parameter. Then the domain stays pure.

## M3: Hypothesis

- Build the valid thing directly instead of throwing invalid ones away. For exact splits, choose cut points in the amount.
- Properties that repeat the code prove nothing. "The sum is right" is better than the same formula twice.
- Tests against a database need fewer examples and a clean start for each one. Keep the many examples for the pure code.

## M4: payments

- Three clocks have to fit together: 3 s per attempt, 10 s in total, and the client's own timeout. If the client gives up first, it repeats while you are still working. This is the `409` in progress.
- "Timeout" does not mean "not charged". It means "unknown". So never set `failed` because of a timeout.
- A request in progress whose process died must not block its key for ever. Use a time limit for the claim.
- Store the fingerprint of the request with the key. The path belongs to it, too.
- After `payment_rejected`, the same key may start a new settlement. It then has a new ID, and so a new key for the provider.
- In the last step, write "set the payment ID, whatever the state is", and not "set state to pending".

## M5: webhooks

- `await request.body()` gives the raw bytes. As soon as you declare a Pydantic model for the body, FastAPI parses it before your check.
- The secret is Base64 after the prefix `whsec_`. The key is the decoded bytes.
- `hmac.compare_digest` compares in constant time. It does not like `str` with special characters, so compare bytes.
- Invalid Base64 in the header is an invalid signature, and not a `500`.
- Unknown fields in events are allowed. Providers add some without asking.
- `INSERT … ON CONFLICT DO NOTHING` tells you whether you saw the event for the first time. If the work after it fails, the transaction must also undo this row.
- The problem body of a `401` has the usual form and does not say which check failed. Your log may say it.

## M6: the audit log

- `jsonb` sorts keys and removes spaces. A hash over it does not survive. Use `text`.
- Hash the bytes that you store. Do not build the text twice.
- An empty chain has no last row to lock. This is another reason for locking the group.
- The chain shows changes in the middle. It does not show that the end is missing, and not that an administrator calculated everything again. The copy of the latest hash outside does.
- A log for ever and the right to be deleted (GDPR) contradict each other. Store user IDs and no names. If an account is deleted, the ID no longer leads to a person.

## M7: exports

- Python's `csv` module knows quotes and CRLF, but nothing about formulas.
- Protect texts, not amounts. `-33.34` is a number and must stay one.
- Not every currency has 2 decimal places. JPY has 0 and KWD has 3. Format with integers, not with a division by 100.
- A server-side cursor lives in one transaction. After a crash it is gone. A keyset query (`WHERE id > :last`) can start again anywhere.
- IDs that grow with time help here. Be careful with "last entry": a transaction with a smaller number can commit later. The lock per group rules this out.
- `StreamingResponse` with a generator sends `200` before the first part is read. Open the first part before you answer.

## M8: tests of the tests

- `mutmut` 3.10 also runs on Windows. There it starts a new process for each mutant instead of using `fork`. If you find older advice to use WSL, it is out of date.
- Tests with random input make mutation tests slow and unstable. Fix the seed, and lower the number of examples for this run.
- In `git bisect run`, the exit code 125 means "cannot be tested, skip this commit". Use it if the service does not start.
- An old commit may need an older database schema. Give each run its own empty database.

## M9: backups

- `pg_dump` alone is a file. A backup is a file that you have restored.
- After a restore, sequences, roles and rights are different things. `pg_dump` of one database does not contain roles.
- The restored database does not know about the last webhooks. The provider does.

## Finding a bug

| You see | Look at |
|---------|---------|
| One cent too much or too little | A float, or rounding each share alone |
| Balances do not add up to zero | A code path that updates balances without an entry |
| `deadlock detected` | Two locks in different order. Group first, then accounts by ID |
| Signature is always wrong | Parsed and written again, a proxy that changed the body, or a secret that was not decoded |
| Paid, but still pending | Was the event refused (`401`), repeated, or different in amount? The metric by result shows it |
| Two payments for one intention | A new key per attempt instead of per settlement |
| Audit check fails without an attacker | `jsonb`, or a time written in another format |
| Export has doubled lines | The cursor was saved before the object, or two workers had the same job |

---

← [Milestones](milestones.md) · [Rubric](rubric.md) →
