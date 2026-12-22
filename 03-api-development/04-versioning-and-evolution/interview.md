# Versioning and Evolution — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. Why version an API?
2. Name a breaking change and a safe one.
3. Where can the version go?

## Intermediate

4. URL or header versioning?
5. How do you rename a field with no downtime?
6. How do you support two versions without duplicating logic?

## Advanced

7. How does date-based versioning work?
8. How do you decide that a version can be retired?
9. How do you prevent accidental breaking changes?

---

## Answer sketches

<details><summary>Show</summary>

**1.** To make incompatible changes without breaking existing clients.

**2.** Removing a field; adding an optional field.

**3.** In the URL, a header or media type, or a date header.

**4.** URL: visible and easy to route. Header: cleaner URLs, less obvious. Most public APIs choose the URL or a date header.

**5.** Provide both, move clients, measure, then remove the old one.

**6.** One core in the latest shape, plus small adapters at the edge.

**7.** Each account is pinned to a date. Responses pass through a chain of transformers, one per breaking change after that date.

**8.** Usage per client is zero or each remaining client has agreed, after notice and brownouts.

**9.** Compare the API description in CI, run contract tests from consumers, and replay recorded traffic.

</details>
