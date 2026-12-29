# Docker Images — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/build-cache.ts`. Why does the careless Dockerfile need 1,220 s for 20 commits?
2. Without `.dockerignore`, the image contains bcrypt for `win32-x64`. Explain step by step how it got there.
3. Why does `CMD ["node", "dist/server.js"]` without a handler still wait 10 s?

## B. Build

4. Add a third Dockerfile to the script that copies `package.json` only (not the lock file) before `npm ci`. What goes wrong?
5. Add the cache mount: when `npm ci` must run, let it take 10 s instead of 45 s if the previous lock file's packages are in the cache.
6. Write a `.dockerignore` for a project with `node_modules`, `.git`, `.env.local`, `coverage`, `dist` and a `docs` folder of 2 GB of videos.
7. Write a start script that runs database migrations and then starts the server, so that the server is PID 1.

## C. Reason

8. Your CI builds take 9 minutes, although the Dockerfile is well ordered. Each build runs on a fresh machine. Why, and what do you do?
9. A colleague wants `FROM node:22-alpine` to save 60 MB. What do you check first?
10. Security wants every image rebuilt each night to get the latest patches. How does that fit with pinning by digest?
