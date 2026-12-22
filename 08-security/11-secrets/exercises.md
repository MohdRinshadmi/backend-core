# Secrets Management — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/secrets.ts`. Which line does the scanner not report, although it contains the word `token`, and why?
2. Why does the redaction overlook the password in `note`?
3. What would happen if steps 1 and 2 of the rotation were swapped?

## B. Build

4. Write `loadConfig` for your project, with all the errors in one message.
5. Set up a hook that scans before each commit. Test it with an invented key.
6. Extend `Signer`: tokens have an expiry time, and `remove` refuses if valid tokens may still exist.
7. Let a running process take over a new database password without a restart.

## C. Reason

8. A colleague says: "The repository is private, so it is all right." What do you answer?
9. The secrets manager is unreachable for ten minutes. What should your service do?
10. An employee who knew all production passwords leaves. What has to be done, and how do you avoid it next time?
