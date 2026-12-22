# Dangerous Input — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. A fuzzer
Write a program that takes valid JSON inputs and changes them at random: missing fields, wrong types, huge numbers, deep nesting, `__proto__`. Report every 500, and every answer that takes longer than a second.

## 2. From pollution to damage
Find out, in a test project of your own, how a polluted prototype turns into more than `isAdmin`.

**Hint:** which options do libraries read without setting them, for example in `child_process` or in template engines?

## 3. A processing cell
Let pictures from users be resized in a separate process: 256 MB of memory, 5 seconds, no network, only one folder. What happens to the request if the process dies?

## 4. Find bad expressions
Write a program that finds all regular expressions in a code base, and looks for nested repetitions. Compare with a ready-made tool. What does yours miss?
