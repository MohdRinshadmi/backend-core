# ETags — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Explore

**1.** `304 Not Modified`. Authenticated requests answered with 304 do not count against GitHub's primary rate limit.

**2.** The client already has it. The response only confirms it is current.

**3.** `If-None-Match`. The date is ignored.

## B. Build

**4.** 304, because `*` matches any existing version.

**5.** Keep `version` beside the document, increase it on each write, and use `` `"${version}"` ``. The body is no longer hashed.

**6.** If `If-None-Match` is `*` and the document exists, return 412. Otherwise create it.

**7.** GET the newest version, apply the user's change to it, or show both, and PUT again with the new ETag. Limit the number of retries.

## C. Reason

**8.** It changes on every request, so 304 never happens. Derive it only from content.

**9.** Full downloads whenever the load balancer switches server. Base the value on content, not on inode or local modification time.

**10.** Another request can write between the steps. Put the comparison in the `WHERE` clause.
