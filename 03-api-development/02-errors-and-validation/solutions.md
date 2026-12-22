# Errors and Validation — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Four. The client can show them all in a form at once.

**2.** Only 500. A sudden rise in the others is worth a look in the morning.

**3.** Return a new typed value rather than a true/false answer. The rest of the code accepts only that type, so unchecked data cannot get in.

## B. Build

**4.**

```ts
const optional = <T>(s: Schema<T>): Schema<T | undefined> =>
  (v, path, issues) => (v === undefined ? undefined : s(v, path, issues));
```

**5.**

```ts
const enumOf = <T extends string>(...values: T[]): Schema<T> => (v, path, issues) =>
  values.includes(v as T) ? (v as T) : issue(issues, path, "invalid_value", `must be one of ${values.join(", ")}`);
```

**6.**

```ts
catch (e) {
  if ((e as { code?: string }).code === "23505") throw new HttpError(409, "email_taken", "Email already registered");
  throw e;
}
```
Check the constraint name as well, if the table has more than one unique constraint.

**7.** They are always strings. Convert explicitly: `/^\d{1,3}$/.test(s) ? Number(s) : fail`, then check the range.

## C. Reason

**8.** Anyone with an apostrophe, a hyphen, an accent or a non-Latin script: O'Brien, José, വിദ്യ. Limit length and refuse control characters instead.

**9.** Both checks pass. Without a unique constraint, you get two accounts with one email.

**10.** It reveals your technology, table names and host. Attackers use such details to prepare.
