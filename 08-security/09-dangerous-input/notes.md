# Dangerous Input — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Not only the content can be malicious, but also form, size and depth.

## Overview
| Attack | Remedy |
|---|---|
| Path traversal, Zip Slip | `resolve` + `relative`, or your own IDs |
| Prototype pollution | Schema, `Map`, refuse `__proto__` |
| ReDoS | Limit the length, one way to match, RE2 |
| Decompression bomb | Limit on the output |
| XXE, `pickle` | Switch off, or a different format |

## Order at the entrance
Size → decode → parse → schema → create your own type → only then work with it

## What trips people up
- On Windows `\` separates folders as well, and `C:x` is a path of its own. `path.resolve` knows this, and your regex does not.
- `JSON.parse` creates `__proto__` as an ordinary field. Harmless, until somebody copies it.
- The regex engine in V8 compiles after some runs. A short measurement therefore says little.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
