# Dependencies and Versioning — Cheat Sheet

| Range | Allows |
|---|---|
| `^1.2.3` | `>=1.2.3 <2.0.0` |
| `^0.2.3` | `>=0.2.3 <0.3.0` |
| `^0.0.3` | `>=0.0.3 <0.0.4` |
| `~1.2.3` | `>=1.2.3 <1.3.0` |
| `1.x` | `>=1.0.0 <2.0.0` |
| `1.2.3` | exactly |
| `^2.0.0-rc.1` | rc.1+ of 2.0.0, then 2.x.y |

```bash
npm ci                         # exact lockfile install (CI, Docker)
npm install pkg@^2             # add / change a range
npm outdated                   # wanted vs latest
npm ls pkg                     # why is it installed, how many copies
npm explain pkg
npm dedupe
npm update pkg                 # within the range
npx npm-check-updates -u       # bump ranges (review!)
corepack enable && corepack use pnpm@9   # pin the package manager
```

```jsonc
// package.json
{ "engines": { "node": ">=22" }, "packageManager": "pnpm@9.15.0",
  "overrides": { "colorlib": "2.9.0" } }       // npm; pnpm/yarn: "resolutions"
```

```jsonc
// renovate.json
{ "extends": ["config:recommended"], "minimumReleaseAge": "3 days",
  "packageRules": [
    { "matchUpdateTypes": ["minor", "patch"], "groupName": "minor and patch", "automerge": true },
    { "matchUpdateTypes": ["major"], "dependencyDashboardApproval": true } ] }
```
