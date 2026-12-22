# Workflows — Cheat Sheet

```ts
// the heart of every engine
async function step<T>(name: string, fn: (key: string) => Promise<T>): Promise<T> {
  const position = next++;
  const old = await load(workflowId, position);
  if (old) { if (old.name !== name) throw new NotDeterministic(); return old.result as T; }
  const result = await fn(`${workflowId}:${name}`);
  await save(workflowId, position, name, result);
  return result;
}
```

```sql
-- chain: done and next in one transaction
BEGIN;
UPDATE jobs SET state = 'done' WHERE id = $1 AND attempts = $2 AND state = 'running';   -- 0 rows? ROLLBACK
INSERT INTO jobs (type, payload) VALUES ('next.step', $3);
COMMIT;
```

| Situation | Use |
|---|---|
| 2–3 steps | Chain of jobs |
| Many parts, one end | Fan-in with a table, or a BullMQ flow |
| Days, people, many services | Durable execution |
| Undo after an error | Saga, on top of one of these |

| Option of a BullMQ child | If it fails for good |
|---|---|
| none | The parent keeps waiting |
| `failParentOnFailure` | The parent fails too |
| `ignoreDependencyOnFailure` | The parent continues without it |
