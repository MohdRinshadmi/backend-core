# Authentication vs Authorization — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Find the holes
Write a small API with ten endpoints and hide three authorization bugs in it: an export, a nested resource, and a bulk update. Give it to a friend, or come back to it in a week.

## 2. Authorization test generator
Read your OpenAPI file and generate, for each route with an ID, a test that a second user is refused.

## 3. Row-level security
Move the ownership rule into PostgreSQL policies. Show that a query with no `WHERE` returns only the tenant's rows.

**Hint:** the application must not connect as the table owner.

## 4. Safe impersonation
Design "view as customer" for support staff: who may use it, for how long, what they cannot do, and what gets logged.
