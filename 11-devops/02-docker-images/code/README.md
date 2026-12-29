# Docker Images — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 11-devops/02-docker-images/code/build-cache.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [build-cache.ts](build-cache.ts) | Docker's cache rules with two orders of instructions, a build without `.dockerignore`, multi-stage sizes, a tag that moves, and who receives SIGTERM |
