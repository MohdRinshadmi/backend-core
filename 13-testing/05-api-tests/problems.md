# API Tests — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. An access-control matrix
For an API with users, admins and two tenants, generate tests for every endpoint and every role pair from a table of who may do what. Find a missing check.

**Hint:** Module 08 Topic 08 Broken Access Control.

## 2. Schema-checked by default
Load an OpenAPI file, and make every API test automatically validate request and response bodies against it. Fail on undocumented status codes.

## 3. Fuzz the API
Send thousands of random and malformed bodies, headers and paths to every endpoint. Fail on any 500 or response time over 1 second.

## 4. Smoke tests after deploy
Turn a subset of the API tests into a smoke suite that runs against a deployed environment with a test account and cleans up after itself.
