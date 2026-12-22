# Memcached vs Redis — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Choose

1. HTML fragments for a busy site; a live leaderboard; login sessions; rate limiting?
2. A small service on one machine with 200 MB of hot data. Which one?
3. Why does Memcached make better use of a 64-core machine?

## B. Build

4. Run `code/leases.ts`. Which step protects against the late reader?
5. In the script, how many keys move when one of ten servers is lost?
6. Talk to Memcached without a library.
7. Build leases with Redis.

## C. Reason

8. You cache sessions in Memcached, and a server restarts. What do users notice?
9. Typical values grow from 100 bytes to 2 KB, and the hit rate falls although memory seems free. Why?
10. "We need Memcached because Redis is single-threaded." How do you check that?
