# Containers — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 11-devops/01-containers/code/layers.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [layers.ts](layers.ts) | Layers addressed by content and shared across ten images, copy-on-write for two containers, a deleted cache and a deleted secret that are still in the image, and a timestamp that breaks the cache |
