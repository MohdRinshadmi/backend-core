# Dependencies and Versioning — Code

Needs Node 22+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 15-development-workflow/08-dependencies-and-versioning/code/versions.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails. Package names and release dates are made up.

| File | What it shows |
|------|---------------|
| [versions.ts](versions.ts) | A semver range matcher with npm's rules, the same `package.json` installed on three days with and without a lockfile, shared dependencies deduped or nested, and libyears for a dependency list |
