# Module 13 — Testing

How to know your code works before your users find out it does not: which tests to write and at what level, how to keep them fast and trustworthy, and how to tell whether they would catch a bug at all. In each step, the easy default gives false confidence: mocks that pass while the SQL is wrong, end-to-end tests that fail at random, shared data that makes tests depend on their order, and a 100% coverage number from tests that check nothing.

**Before you start:** Module 03, Topics 01, 02 and 05 (REST, errors and validation, OpenAPI), Module 04 (databases, transactions, migrations), Module 06, Topic 01 (layers and ports) and Topic 04 (service communication), and Module 11, Topic 08 (continuous integration). They are assumed here.

**By the end you can:** choose the right mix of test levels for a system, write fast unit tests with Node's own test runner, use stubs, spies, mocks and fakes without hiding real bugs, test against a real database with isolation that stays fast, test an API over real HTTP, keep services compatible with consumer-driven contracts, write end-to-end tests that wait correctly and do not flake, build test data with factories that is safe in parallel, find unexpected inputs with property-based tests and shrinking, and judge a test suite by mutation testing instead of coverage alone.

Topic 01 is the overview. Topics 02 and 03 are about unit tests, 04 to 07 climb the levels (database, API, contracts between services, whole journeys), and 08 to 10 are about making tests trustworthy (isolated data, generated inputs, measuring what the tests catch). Do Topic 01 first and Topic 02 before 03. Topic 08 is best after 04 and 07.

The scripts need no test framework install, no Docker and no browser. They use Node's built-in `node:test`, `node:sqlite`, real HTTP servers, real worker threads and V8's own coverage counters. Where a framework would hide the idea (a contract broker, a property-testing library, a mutation tester), the script rebuilds the essential part in a few dozen lines, and the lesson shows the real tool.

Every topic folder has the same files: the lesson (`README.md`), `notes.md`, `cheatsheet.md`, `exercises.md`, `solutions.md`, `problems.md`, `interview.md`, `resources.md` and `code/`.

## Topics (in order)

| # | Topic | Runnable code |
|---|-------|---------------|
| 01 | [Testing Strategy](01-testing-strategy/) | yes |
| 02 | [Unit Tests](02-unit-tests/) | yes |
| 03 | [Test Doubles](03-test-doubles/) | yes |
| 04 | [Integration Tests](04-integration-tests/) | yes |
| 05 | [API Tests](05-api-tests/) | yes |
| 06 | [Contract Tests](06-contract-tests/) | yes |
| 07 | [End-to-End Tests](07-end-to-end-tests/) | yes |
| 08 | [Test Data and Isolation](08-test-data-and-isolation/) | yes |
| 09 | [Property-Based Testing](09-property-based-testing/) | yes |
| 10 | [Coverage and Mutation Testing](10-coverage-and-mutation-testing/) | yes |

← [Course index](../README.md)
