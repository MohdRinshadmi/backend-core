# Versioning and Evolution — Cheat Sheet

| Change | Safe? |
|---|---|
| New endpoint, new optional parameter | ✅ |
| New response field | ✅ |
| Rename or remove a field | ❌ |
| Change type or format | ❌ |
| New required parameter | ❌ |
| Stricter validation | ❌ |
| New enum value in responses | ⚠️ warn clients |
| Error code or default changed | ❌ |

```
/v2/orders                                       version in the URL
Accept: application/vnd.acme.v2+json             version in a header
Api-Version: 2026-01-31                          version by date
Sunset: Wed, 30 Jun 2027 00:00:00 GMT            when it ends
```

```bash
oasdiff breaking old.yaml new.yaml               # fail the build on breaking changes
```
