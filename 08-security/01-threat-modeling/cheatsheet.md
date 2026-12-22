# Threat Modeling — Cheat Sheet

```
1. Draw      parts, stores, flows, trust boundaries
2. Ask       STRIDE for each part, boundaries first
3. Rank      likelihood (1–3) × impact (1–3)
4. Decide    fix | reduce | transfer | accept (who? until when?)
5. Check     one test per threat that you fixed
```

| At every boundary | |
|---|---|
| Who? | Authentication |
| May they? | Authorization |
| Is the form right? | Validation, size limits |
| Can I prove it later? | Audit log |
| What if there is too much of it? | Limits, timeouts |

```markdown
<!-- THREATS.md -->
| ID | Part | STRIDE | Threat | L | I | Decision | Owner | Test |
|----|------|--------|--------|---|---|----------|-------|------|
| T1 | webhook | S | forged "paid" message | 3 | 3 | signature | ada | webhook.test.ts |
```
