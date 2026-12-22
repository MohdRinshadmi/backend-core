# RBAC, ABAC and ReBAC — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Choose the model

1. Which model fits: a blog with authors and editors; Google Drive; expense approval by amount; a Unix file?
2. Your roles are `editor-fr`, `editor-de`, `editor-fr-senior`. What went wrong?
3. Name the permissions for a support agent who may view orders and issue refunds up to £50.

## B. Build

4. Run the script. Add "managers approve only in their own region".
5. Why is the tenant check outside the role rules?
6. Write `listInvoices(user)` that returns only permitted rows, using SQL.
7. Log refusals.

## C. Reason

8. A manager is also the owner of the invoice. Should they be able to approve it?
9. You load 50 invoices per page and then filter by permission in code. What goes wrong?
10. A user has two roles. One permits, the other says nothing. And if you add explicit denies?
