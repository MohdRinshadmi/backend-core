# Integration Tests — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. A parallel-safe suite
Write an integration suite for a multi-tenant API where each test creates its own tenant, so all tests run in parallel against one database with no cleanup.

## 2. Migration tests
Test every migration of a project: from empty to latest, and from the previous release to latest with realistic data. Check that the down migrations, if any, really work.

## 3. Concurrency bugs
Write integration tests that run two transactions at the same time to show a lost update and a write skew in PostgreSQL at READ COMMITTED, then show the fixes.

**Hint:** Module 04 Topic 06 Isolation and Locking.

## 4. Fast PostgreSQL tests
Measure an integration suite with default PostgreSQL settings, with fsync off and tmpfs, with template databases and with rollback per test.
