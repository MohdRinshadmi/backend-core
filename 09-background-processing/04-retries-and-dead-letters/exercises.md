# Retries and Dead Letters — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/retries.ts`. Why do "15 attempts" need more calls than "5 attempts", and why is the last job done only 57 minutes after the outage?
2. Sort into temporary, permanent, later: `ECONNRESET`, 404, 503, 429, `SyntaxError` in JSON from the partner.
3. Change the cap to 10 minutes. What happens to the calls and to the time after the outage?

## B. Build

4. Add a deadline to the simulation: jobs older than 30 minutes are thrown away.
5. Write a wrapper `withTimeout(handler, ms)` that passes an `AbortSignal` to the handler.
6. Give `redrive` a dry run that only shows what would happen.
7. Write the alarm rule for the DLQ: which types, which threshold, who is informed?

## C. Reason

8. A handler sends a mail and then updates the CRM. The CRM is down for two hours. What does the customer experience?
9. After a deploy, 10% of jobs need a second attempt, but none die. Is everything all right?
10. `attempts` is set back to 0 on redrive. What could go wrong with fencing from Topic 02?
