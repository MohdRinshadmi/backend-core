# Safe Methods — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Safe-method linter
Write a script that scans your route files and reports GET handlers containing `INSERT`, `UPDATE`, `DELETE`, `.save(` or `.create(`. Add an allow-list with reasons.

## 2. Runtime guard
For GET and HEAD, run the handler with a read-only database connection, so a mistake fails loudly.

**Hint:** PostgreSQL has `SET TRANSACTION READ ONLY`.

## 3. Magic login link
Design one-click login by email that survives scanners, works when opened on another device, and cannot be replayed.

## 4. Read-only mode
Add a switch that keeps safe methods working and answers 503 with `Retry-After` to the others. Use it for a pretend database migration. Which GETs break?
