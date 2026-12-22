# Retries and Dead Letters — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Each job keeps trying during the outage instead of dying early. Towards the end, pauses are up to an hour, and whoever fails just before the end waits that long.

**2.** Temporary: `ECONNRESET`, 503. Later: 429. Permanent: 404, as a rule. Broken JSON is unknown: often it is an error page from a proxy, so retry, limited.

**3.** The last job is done at most ten minutes after the outage, but 229 jobs die, and the assertion fails. With shorter pauses, 15 attempts no longer cover an hour. A lower cap needs more attempts, about 25 here. With them nobody dies, but there are more calls.

## B. Build

**4.** Check `t - created > 1800` before the call. Do not count it as dead but as expired. That is a number of its own.

**5.** `const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms)`, then `handler(payload, ac.signal)`. The handler must pass the signal on, or it continues to run.

**6.** Return the list with ID, change in the payload and time, without writing. Make it the default, and ask for `--yes` to carry it out.

**7.** Payments and legal duties: at the first one, to whoever is on call. Mails: more than 20 in an hour, as a ticket. And for everyone: oldest dead letter older than a week.

## C. Reason

**8.** One mail per attempt. Two jobs, or an idempotency key for the mail.

**9.** No. Something has become unreliable. It costs time and capacity, and the next small fault will let jobs die.

**10.** The token becomes smaller again. An old worker with the token 1 would match the new first run. Use a separate column for the token, which only ever grows.
