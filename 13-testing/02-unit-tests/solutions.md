# Unit Tests — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Only the "1d" case uses the missing unit. Every other case, including all five rejections, behaves correctly. One test per case means the failure names the input.

**2.** They all divide evenly, where `floor` and `ceil` agree. The bug only shows when there is a remainder.

**3.** The test expects "ships today", which is true from 00:00 to 13:59. From 14:00 to 23:59 (10 hours, 600 minutes) it is false.

## B. Build

**4.** "0s" → 0. "1h0m" → 3,600,000. "99999999h" is about 3.6 × 10¹⁴ ms, still a safe integer, so it works. Decide whether a maximum is a business rule, and test it if so.

**5.** Cases: "Hello World" → "hello-world", "  a   b  " → "a-b", "Café déjà vu" → "cafe-deja-vu", "C++ & Go!" → "c-go", "" → "" or an error, a 300-character title truncated.

**6.** `isTrialActive = (start, now) => now.getTime() - start.getTime() < 14 * 86_400_000`. Test exactly 14 days minus 1 ms (active) and exactly 14 days (expired). Use UTC timestamps so time zones and daylight saving changes do not matter, and add a test across a daylight-saving change.

**7.** `mock.timers.enable({ apis: ["setTimeout"] })`, call the debounced function 3 times, `tick(299)` → not called, `tick(1)` → called once, with the last arguments.

## C. Reason

**8.** They touch I/O: a database, the file system, real timers or sleeps, or heavy setup in `beforeEach`. Real unit tests take about 1 ms each.

**9.** Usually not directly. Test them through the public function. If a helper is complex enough to need its own tests, it may deserve to be its own public module.

**10.** When all the asserts check one behavior, for example several fields of one returned object.
