# ETags — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Explore

1. Find the ETag of any GitHub API response, then send it back. What do you get?
2. Why does the body of a 304 have to be empty?
3. Both `If-None-Match` and `If-Modified-Since` are present. Which wins?

## B. Build

4. Run the code. Then send `If-None-Match: *` on a GET. What happens and why?
5. Change the ETag to come from a version counter.
6. Make PUT support "create only if it does not exist".
7. Write the client's side of a 412.

## C. Reason

8. Your ETag includes the current time. What is the effect?
9. Two servers calculate different ETags for the same file. What do users experience?
10. Why is `SELECT version`, then compare, then `UPDATE` unsafe?
