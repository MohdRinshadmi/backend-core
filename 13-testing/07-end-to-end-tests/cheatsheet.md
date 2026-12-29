# End-to-End Tests — Cheat Sheet

```ts
// poll until a condition holds
async function eventually<T>(check: () => Promise<T | undefined>, timeoutMs = 5000, everyMs = 50) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const v = await check(); if (v !== undefined) return v;
    if (Date.now() > deadline) throw new Error(`not met in ${timeoutMs} ms`);
    await new Promise((r) => setTimeout(r, everyMs));
  }
}
const email = `e2e-${crypto.randomUUID()}@test.example`;   // unique data
const traceparent = newTraceparent();                        // print on failure
```

```ts
// Playwright
test("checkout", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByText("Order confirmed")).toBeVisible({ timeout: 10_000 }); // retries until visible
});
```

```bash
npx playwright test --retries=0 --trace=retain-on-failure
npx playwright show-trace trace.zip
```

| Do | Don't |
|---|---|
| Poll with timeout | `sleep(2000)` |
| Unique user per test | Shared `e2e@test` account |
| Report and quarantine flaky tests | Silent `--retries=3` |
| 5–20 critical journeys | Every rule end to end |
| Trace ID in failures | "Timeout" |
