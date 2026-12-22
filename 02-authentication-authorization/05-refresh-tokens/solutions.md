# Refresh Tokens — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** r1 and r2 are used, r3 is current. Replaying r1 raises the alarm, the family is revoked, and r3 stops working.

**2.** A separate login creates a separate family.

**3.** Otherwise each refresh would extend the login, and it could last for ever.

## B. Build

**4.** Keep the successor with the used row. If it is reused within 10 s, return that same successor without raising the alarm. You must store it encrypted, since you only keep hashes otherwise.

**5.**

```ts
async function api(url: string, init: RequestInit = {}) {
  const call = () => fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${access}` } });
  let res = await call();
  if (res.status === 401) { access = await getToken(); res = await call(); }
  return res;
}
```
Only one retry, or a permanent 401 becomes an endless loop. This version expects `headers` to be a plain object.

**6.** One row per family with name, last use and place. Logging out revokes that family.

**7.** Revoke all families of that user, except perhaps the current one.

## C. Reason

**8.** Yes, as soon as the user refreshes: their token is already used. Until then the thief has access. That is the gap.

**9.** Nobody raises the alarm. An absolute family lifetime limits the thief.

**10.** The token is 256 random bits. Guessing is impossible at any speed.
