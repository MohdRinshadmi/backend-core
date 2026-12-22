# Broken Access Control — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Few: choosing the field, `AND owner = ?`, and returning selected columns. The hole is small in the code and big in effect.

**2.** `PATCH /users/2` with `{"role":"admin"}`. The loop takes over every field.

**3.** The route has no `allow`. No rule means no, for everyone. That is how the omission is noticed.

## B. Build

**4.** The list needs `WHERE owner = ?`. For delete expect 404 on a foreign order, and check afterwards that it is still there.

**5.** Compare the keys of `strict` with the routes in `cases`, with the IDs replaced by `:id`. Report each missing one.

**6.** A `tenant_id` on users and orders, and in every query. Test an admin of company A against company B. That is exactly the case that is often missing.

**7.** A table `shares (order_id, user_id, right)`. Reading: `owner = ? OR EXISTS (SELECT … right IN ('read','write'))`. Changing: only `write`. This is the beginning of ReBAC.

## C. Reason

**8.** A separate role with a separate route, reading only, with a reason or ticket number, and an entry in the audit log that the customer can see if possible. No shared master password.

**9.** It sees only the route and the role, but not who order 17 belongs to. It also does not see calls that go past it.

**10.** Close it. Find out from the logs who fetched which invoices, above all consecutive IDs. Speak with data protection: there are short deadlines for reporting (72 hours under the GDPR). Then look for the same pattern in all routes, and add tests.
