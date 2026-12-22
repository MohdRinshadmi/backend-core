# Dependencies and the Supply Chain — Cheat Sheet

```bash
npm ci --ignore-scripts             # pipeline
npm audit --omit=dev                # known holes in production
npm audit signatures                # signatures and provenance
npm ls <package>                    # through whom does it get in?
npm outdated                        # what is old?
npm sbom --sbom-format=cyclonedx    # inventory
npm view <package> time maintainers # before adding
```

```ini
# .npmrc
min-release-age=7
ignore-scripts=true
save-exact=true
@company:registry=https://npm.company.example
```

```yaml
# GitHub Actions
permissions: { contents: read }
steps:
  - uses: actions/checkout@<full-commit-sha>   # with the version as a comment
```

| `package.json` | Allows |
|---|---|
| `1.2.3` | only this one |
| `~1.2.3` | 1.2.x from 1.2.3 |
| `^1.2.3` | 1.x from 1.2.3 |
| `^0.2.3` | 0.2.x from 0.2.3 |
