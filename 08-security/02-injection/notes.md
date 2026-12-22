# Injection — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Command and data separately. Then data can never become a command.

## What for what
| Place | Safe way |
|---|---|
| SQL value | Parameter |
| SQL list | `= ANY($1)` or one placeholder per value |
| Column, direction | Choose from a fixed list |
| `LIKE` | Parameter, and escape `%` and `_` |
| Document query | Check the type with a schema |
| Shell | `execFile` with arguments, `--` before names |
| Log line | JSON log, so that line breaks stay inside the text |

## Second layer
Database role with few rights · limits on rows · alert on many syntax errors

## What trips people up
- A template tag such as `` sql`...${x}` `` is safe (it makes parameters). A plain template string looks almost the same and is not.
- On Windows, `.bat` and `.cmd` files need a shell. Node refuses to start them without `shell: true`, because arguments cannot be passed to them safely.
- `ORDER BY ?` raises no error, it just does not sort.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
