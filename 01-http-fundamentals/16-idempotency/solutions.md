# Idempotency — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Classify

**1.** Yes; no; yes; no; yes.

**2.** By HTTP's definition, yes: the user did not ask for the increase. The counter itself does change.

**3.** The disabled button helps. The key, created when the form loads, stops it. A unique constraint in the database is the last line.

## B. Build

**4.** Two. Different keys mean different intentions.

**5.**

```ts
const key = crypto.randomUUID();            // outside the loop
for (let i = 0; i < 4; i++) {
  try {
    const r = await fetch(url, { method: "POST", headers: { "Idempotency-Key": key }, body });
    if (r.status < 500 && r.status !== 409 && r.status !== 429) return r;
  } catch { /* network failure: try again */ }
  await sleep(200 * 2 ** i * Math.random());
}
throw new Error("gave up");
```

**6.** It is processed again. Choose a period longer than your longest retry, and document it.

**7.** In one transaction: `INSERT INTO processed(message_id) … ON CONFLICT DO NOTHING`; if one row was inserted, apply the effect; commit; then acknowledge.

## C. Reason

**8.** The key remains unfinished. On retry, call the provider with the **same** provider-side key, so it returns the original charge, then save it.

**9.** Otherwise one customer could reuse or guess another's key and receive their stored response.

**10.** No. It blocks two real purchases of the same price on one day. It identifies content, not intention.
