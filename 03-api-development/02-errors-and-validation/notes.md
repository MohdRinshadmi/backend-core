# Errors and Validation — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Parse, don't validate: turn `unknown` into a typed value once, at the edge.

## Order of checks
size → content type → JSON syntax → shape and limits → business rules → database constraints

## Error anatomy
| Field | For |
|---|---|
| `status` | Infrastructure |
| `code` | Client programs: stable |
| `message` | Humans: may change |
| `path` | Marking the field in a form |
| `request_id` | Support and logs |

## Expected and unexpected errors
- **Expected** (validation, not found, conflict): typed errors with a clear code, logged quietly.
- **Unexpected** (bugs): generic 500, full stack in the log, alert.

## What trips people up
- `Number("")` is 0 and `Number("abc")` is NaN.
- Regular expressions with nested repetition can freeze the server (ReDoS).
- `typeof null === "object"`, and arrays are objects too.
- Validating, then using the original `req.body` instead of the parsed result.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
