# Layers, Ports and Adapters — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Untangle it
Take the knotted handler at the top of the lesson, or one of your own. Write tests that describe its behaviour first, then move it step by step to ports and adapters. All tests must stay green after each step.

## 2. Boundary checker
Write a script that reads all imports in a project and fails if `core/` imports anything from outside.

**Hint:** a regular expression for `from "…"` is enough at first. Topic 03 has a starting point.

## 3. Second transport
Give one use case three entries: HTTP, a queue worker and a CLI. List what each has to do by itself, and what they share.

## 4. Where is the line?
Take three services you know: a CRUD admin, a payment service, and a proxy. Decide how many layers each deserves, and defend it in half a page.
