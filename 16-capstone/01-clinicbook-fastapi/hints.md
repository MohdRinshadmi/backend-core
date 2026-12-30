# ClinicBook — Hints

> Read a section only when you are stuck there. Each hint points in a direction. None is a full solution.

## Architecture

- **One image, two commands.** API and worker share models and services, but not a process. The worker must survive an API restart.
- **Keep the slot calculation pure.** If it calls the clock or the database, you cannot test a night in March.
- **Commit before you answer.** With a session dependency that commits after `yield`, find out whether that code runs before or after the response is sent. This has changed between FastAPI versions. A client that gets `201` for a rolled-back booking is a nasty bug, so commit in the service.

## M1: errors in FastAPI

- `RequestValidationError` also covers broken JSON. Look at the error type to tell `400` from `422`.
- Its location is a tuple like `("body", "weekly", 0, "end_time")`. The contract wants `weekly[0].end_time`.
- Pydantic puts the rejected `input` into its errors. If you pass that on, you send the password back, and perhaps log it.
- 404 and 405 for unknown routes come from Starlette. Register your handler for Starlette's `HTTPException`, not only for FastAPI's.

## M2: tokens

- `jwt.decode(..., algorithms=["HS256"], audience=..., issuer=..., options={"require": [...]})`. Without `require`, a token without `exp` lives for ever.
- Argon2 on the event loop stops *every* request for 50 ms. Use a thread, and limit how many run at once, because each one also needs memory.
- The lesson describes a grace period for two browser tabs. This contract has none. The client must share one refresh. Write down what you lose and win.
- Locking an account lets an attacker lock out a victim. Weigh this in your threat model. A limit per account *and* address is softer.
- `INCR` and `EXPIRE` are two commands. A crash between them locks somebody out for ever. Use a small Lua script, or set the expiry together with the value.

## M4: time

- `zoneinfo.ZoneInfo`, never an offset. Berlin is not `+01:00`.
- In Python, adding a `timedelta` to an aware local `datetime` moves the *wall clock*, not real time. Convert to UTC first, then add.
- `fold` tells the first 02:30 from the second one in autumn.
- Slim container images may have no time zone database. The package `tzdata` solves it.
- A UTC day is not a clinic day. For "slots on 30 March", start from the local date.

## M5: the race

- Search the PostgreSQL manual for **exclusion constraint**, `tstzrange` and the extension `btree_gist`. Constraints can have a `WHERE`.
- Ranges like `[09:00, 09:30)` include the start and exclude the end, so neighbours only touch.
- Alembic does not detect exclusion constraints on its own. Write this migration by hand.
- With many parallel inserts, PostgreSQL may report a deadlock (`40P01`) instead of the constraint violation (`23P01`). This is a retry, not an error 500. Retry the *whole* transaction a few times.
- After an integrity error the session is unusable until you roll back.
- If your race test never fails with the naive version, it does not test the race. Check that the requests really use several connections: a pool of 1 hides everything.

## M6: idempotency

- The key belongs to the user. Two people may send the same one.
- Build the fingerprint from the parsed body, not from its bytes. The order of fields must not matter.
- Do not store `slot_taken`. The slot may be free a minute later, and the client is allowed to try again.
- Set `lock_timeout`, so that a waiting duplicate does not hold a connection for ever.

## M7: speed

- Fetch `limit + 1` rows. The extra one tells you whether there is a next page.
- `(starts_at, id) > (:s, :i)` as a row comparison uses the index. The version with `OR` often does not.
- For descending order, turn the comparison round as well.
- For the slot search, fetch the booked ranges of the whole period in *one* query, then calculate in Python.
- Run `ANALYZE` after seeding. Without statistics, the planner guesses.

## M8: reminders

- A sleeping task per appointment (`asyncio.sleep(86400)`) dies with the next deploy. The database remembers, the process does not.
- The claim is one statement with `RETURNING`. Two statements are a race.
- A partial index on `due_at`, only for pending jobs, stays small for ever.
- "24 h before" means 24 real hours. After a clock change, the reminder for 09:00 comes at 08:00 or 10:00. That is what the contract says. Would your users prefer the same local time? A good question for an ADR.

## M9: operations

- With several uvicorn processes, each has its own Prometheus counters. Use the multiprocess mode of the client, or run one process per container.
- Take the route template from the matched route *after* the request was handled. Unknown paths all count as `unmatched`. Otherwise every bot creates new time series.
- PID 1 must be your process, not a shell. Write `CMD ["uvicorn", …]`, not `CMD uvicorn …`.

## Finding a bug

| You see | Look at |
|---------|---------|
| Every endpoint slow, the database idle | Waiting for connections. Is something slow called while a session is open? |
| `MissingGreenlet` | A lazy load in async SQLAlchemy. Load relations explicitly |
| Two appointments at once | Is the constraint in the *real* database? `\d appointments` in `psql` |
| Slots one hour off | Which of the two conversions uses the server's zone? Run with `TZ=Asia/Kolkata` |
| Reminder sent twice | Lease shorter than sending the mail, or no check on finishing |
| Reminder never sent | Oldest due job, its attempts and its last error. Is a worker running? |
| Test passes alone, fails in the suite | Shared data. Every test creates its own clinic |

---

← [Milestones](milestones.md) · [Rubric](rubric.md) →
