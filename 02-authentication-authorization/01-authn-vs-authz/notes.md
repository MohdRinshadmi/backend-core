# Authentication vs Authorization — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
AuthN = identity. AuthZ = permission. Identity once, permission always.

## Order of checks
```
authenticated?   no → 401
permitted?       no → 403, or 404 to hide that it exists
then do the work
```

## Three levels of authorization
1. **Function**: may this role call this endpoint?
2. **Object**: is this particular invoice yours? ← most often missing
3. **Field**: may you see or set this column (`salary`, `role`)?

## Principles
deny by default · least privilege · check at the data · check fresh state · log refusals

## What trips people up
- 401 is named "Unauthorized" but means unauthenticated.
- Hiding a button in the UI protects nothing.
- In nested URLs, the parent is checked and the child is not.
- Bulk and export endpoints forget the check that the single one has.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
