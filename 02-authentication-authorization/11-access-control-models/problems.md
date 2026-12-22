# RBAC, ABAC and ReBAC — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. ReBAC engine
Store tuples `(object, relation, subject)`. Support groups and folder inheritance. Answer `check` by graph search with cycle protection. Then answer "list everything Ada can view".

## 2. Policy as SQL
From one rule definition, create both a `can()` function and a `WHERE` clause. Prove with random data that they always agree.

## 3. Permission matrix tests
Generate tests for every role × action × ownership × tenant. Make CI fail when a new action has no expected results.

## 4. Adopt an engine
Express the rules of the script in OPA (Rego), Cedar or OpenFGA. Compare readability, testing and latency with your own version.
