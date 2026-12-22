# ETags — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is an ETag?
2. What does 304 mean?
3. ETag or `Last-Modified`?

## Intermediate

4. What is the lost update problem?
5. How do ETags prevent it?
6. Strong or weak?

## Advanced

7. How do you implement the check without a race?
8. When is an ETag a waste of effort?
9. How do ETags work with compression?

---

## Answer sketches

<details><summary>Show</summary>

**1.** An identifier for a specific version of a resource.

**2.** The client's copy is still current, so no body is sent.

**3.** An ETag is exact. `Last-Modified` has one-second precision.

**4.** Two people read the same version and both write. The second silently overwrites the first.

**5.** The client sends `If-Match` with the version it read. The server refuses the write if that has changed.

**6.** Strong means identical bytes. Weak means equivalent content.

**7.** A conditional `UPDATE … WHERE version = ?`, then look at the affected row count. Or lock the row in a transaction.

**8.** When the content changes on every request, when assets have hashed names, or when building it costs as much as sending the response.

**9.** Each encoding is a different representation, so strong tags must differ, or a weak tag covers them all.

</details>
