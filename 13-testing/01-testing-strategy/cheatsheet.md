# Testing Strategy — Cheat Sheet

| Level | Speed | Flaky | Finds | Points at |
|---|---|---|---|---|
| Unit | ms | almost never | logic, edge cases | one function |
| Integration | 10–500 ms | rarely | SQL, config, wiring | one module |
| Contract | ms | rarely | broken APIs between services | one field |
| End-to-end | seconds | often | flows, deploy issues | "somewhere" |

| Good test | Bad test |
|---|---|
| Checks outputs, responses, stored rows | Checks which helpers ran |
| One reason to fail | Twenty asserts on unrelated things |
| Deterministic: no real time, random, network | Depends on time of day, order, sleep |
| Name says the rule: "rejects expired coupons" | "test1", "works" |
| Fast | Waits seconds for nothing |

```
Arrange  → build the inputs
Act      → call the code once
Assert   → check the observable result
```

Every bug fixed → a test that failed before the fix.
