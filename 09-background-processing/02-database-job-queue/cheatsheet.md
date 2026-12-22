# A Job Queue in Your Database — Cheat Sheet

```sql
-- claim (commits at once)
UPDATE jobs SET state = 'running', attempts = attempts + 1, lease_until = now() + interval '30 seconds'
WHERE id = (SELECT id FROM jobs WHERE state = 'ready' AND run_at <= now()
            ORDER BY run_at, id LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING *;

-- heartbeat, finish, fail: only if it is still mine. 0 rows = stop
UPDATE jobs SET lease_until = now() + interval '30 seconds' WHERE id = $1 AND attempts = $2 AND state = 'running';
UPDATE jobs SET state = 'done', lease_until = NULL          WHERE id = $1 AND attempts = $2 AND state = 'running';
UPDATE jobs SET state = 'ready', run_at = now() + $3::interval, last_error = $4
                                                            WHERE id = $1 AND attempts = $2 AND state = 'running';

-- rescuer
UPDATE jobs SET state = CASE WHEN attempts >= 5 THEN 'dead' ELSE 'ready' END
WHERE state = 'running' AND lease_until < now();

-- health
SELECT type, count(*), now() - min(run_at) AS oldest FROM jobs WHERE state = 'ready' AND run_at <= now() GROUP BY type;

-- clean up, in batches
DELETE FROM jobs WHERE id IN (SELECT id FROM jobs WHERE state = 'done' AND run_at < now() - interval '7 days' LIMIT 5000);

ALTER TABLE jobs SET (autovacuum_vacuum_scale_factor = 0.01);
```

```ts
// pg-boss 12
import { PgBoss } from "pg-boss";
const boss = new PgBoss(process.env.DATABASE_URL!);
await boss.start();
await boss.createQueue("mails");
await boss.send("mails", { orderId: 42 }, { singletonKey: "confirm-42", retryLimit: 8, retryBackoff: true });
await boss.work("mails", async ([job]) => confirmMail(job.data));
```
