# Docker Compose — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 11-devops/03-docker-compose/code/compose.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [compose.ts](compose.ts) | A database that is started but not ready, met in four ways over real TCP, startup waves and a refused cycle, which SQLite data survives `stop`, `down` and `down -v`, and which names and ports work from where |
