# Authentication vs Authorization — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is the difference between authentication and authorization?
2. Which comes first?
3. 401 or 403?

## Intermediate

4. What is broken object-level authorization?
5. Where do you put authorization checks?
6. What is least privilege?

## Advanced

7. What is the confused deputy problem?
8. How do you enforce authorization across 50 microservices?
9. How would you find missing checks in an existing system?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Authentication establishes who you are. Authorization decides what you may do.

**2.** Authentication, usually. You cannot apply a user's permissions before knowing the user.

**3.** 401: identify yourself. 403: I know who you are and the answer is no.

**4.** The API checks login but not whether the object belongs to the caller. It heads the OWASP API Security Top 10.

**5.** Coarse ones in middleware, object-level ones in the service that owns the data, ideally inside the query.

**6.** Every person and service has only the access it needs, for as long as it needs it.

**7.** A privileged component is tricked into using its power for someone who lacks it. Pass the original user's identity on and check that.

**8.** Verify identity at the edge, pass a signed identity on, use a shared policy library or engine, and let each service check its own objects.

**9.** List the routes, replay requests as a second user and as no user, compare the results, and add the cases to CI.

</details>
