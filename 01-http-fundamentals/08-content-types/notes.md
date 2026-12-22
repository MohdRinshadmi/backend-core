# Content Types — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
The same bytes mean different things under different labels. Check the label, then parse, then validate.

## The three request formats
| | Looks like | Files? |
|---|---|---|
| JSON | `{"a":1}` | No (base64 adds a third to the size) |
| urlencoded | `a=1&b=two+words` | No |
| multipart | parts between boundaries | Yes |

## Reading a body safely
1. Check the type → 415.
2. Count bytes while reading → 413.
3. Join the buffers, then decode → no broken characters.
4. Parse → 400.
5. Validate → 422.

## JSON traps
- Integers above 2^53 − 1 lose precision. Send large IDs as strings.
- No dates, no `undefined`, no comments, no trailing commas.
- `JSON.parse('{"__proto__":…}')` is harmless by itself. Merging the result carelessly is not.

## What trips people up
- `+` means a space in urlencoded bodies.
- curl `-d` sends urlencoded unless you say otherwise.
- An array field in urlencoded has no single standard (`a=1&a=2` or `a[]=1`).

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
