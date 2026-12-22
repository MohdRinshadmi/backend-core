# OpenAPI — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is OpenAPI?
2. OpenAPI or Swagger?
3. Name three uses.

## Intermediate

4. Design first or code first?
5. How do you keep the spec correct?
6. How do you describe errors?

## Advanced

7. How would you introduce OpenAPI to a large undocumented API?
8. How do you model polymorphism?
9. What are the limits of OpenAPI?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A standard format for describing HTTP APIs so people and tools can use them.

**2.** Swagger was the original name. Today OpenAPI is the specification, and Swagger a set of tools.

**3.** Documentation, client generation, mocking or validation.

**4.** Design first helps teams agree early. Code first stays accurate. Generating from validation schemas combines them.

**5.** Generate it, or test real responses against it in CI.

**6.** A shared Problem schema, referenced for every error status in each operation.

**7.** Generate a first draft from recorded traffic or routes, correct it by hand, add contract tests one endpoint at a time, then enforce it in CI.

**8.** `oneOf` with a `discriminator` property. Check that your generators support it.

**9.** It describes shapes, not behaviour. Order of calls, side effects and business rules still need words and tests.

</details>
