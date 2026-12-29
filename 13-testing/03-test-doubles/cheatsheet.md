# Test Doubles — Cheat Sheet

```ts
import { mock } from "node:test";

const fn = mock.fn((x: number) => x * 2);       // spy with an implementation
fn(3); fn.mock.callCount(); fn.mock.calls[0].arguments;
fn.mock.mockImplementation(() => 0);

mock.method(obj, "send", async () => ({ id: "m1" }));   // replace a method
mock.restoreAll();

mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: 0 });
mock.timers.tick(1000); mock.timers.runAll(); mock.timers.reset();
```

| Vitest / Jest | node:test |
|---|---|
| `vi.fn()` | `mock.fn()` |
| `vi.spyOn(obj, "m")` | `mock.method(obj, "m")` |
| `expect(f).toHaveBeenCalledWith(a)` | `assert.deepEqual(f.mock.calls[0].arguments, [a])` |
| `vi.mock("./db")` | dependency injection, or `mock.module()` (experimental) |
| `vi.useFakeTimers()` | `mock.timers.enable()` |

| Kind | Provides inputs | Checks outputs |
|---|---|---|
| Dummy | – | – |
| Stub | ✓ | – |
| Fake | ✓ | (state can be inspected) |
| Spy | – | ✓ (you inspect) |
| Mock | – | ✓ (verified) |

Shared suite: `function userStoreContract(make: () => Users) { ... }` → run with the fake and the real store.
