# Authentication vs Authorization — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Classify

**1.** AuthN; AuthZ; AuthN; AuthZ; AuthZ without AuthN, because the ticket grants access without saying who you are. Such a thing is called a *bearer* credential.

**2.** 401; 403; 401; 403.

**3.** No. Both are things you know.

## B. Build

**4.** The query that also filters by `accountId`.

**5.** Ownership in the `WHERE`, and an allow-list of fields, so `accountId` cannot be changed to move the invoice elsewhere.

**6.** Keep a list of `[method, path]` with IDs belonging to user A, call each as user B, and assert 403 or 404. Fail the test when a route is missing from the list.

**7.** Register routes through a function that requires a `policy` argument, with an explicit `public` value for open routes.

## C. Reason

**8.** Open DevTools, copy a request, change the method, send it. Or use curl. The UI is never a barrier.

**9.** When existence itself is sensitive, such as a private repository or a patient record.

**10.** They remain admin for up to 12 hours. Shorten the lifetime, or check the role in the database for sensitive actions.
