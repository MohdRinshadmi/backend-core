# CAP and Consistency Models — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Copies of data + unreliable links = a choice between "wait" and "maybe wrong".

## Guarantees users notice
| Guarantee | Without it |
|---|---|
| Read your writes | "I saved it, and it is gone!" |
| Monotonic reads | A comment appears, then disappears on refresh |
| Causal order | An answer is shown before its question |

## Quorum table (N = 3)
| W | R | Overlap | Remark |
|---|---|---|---|
| 1 | 1 | no | Fast, may be stale |
| 2 | 2 | yes | The usual choice |
| 3 | 1 | yes | Writes stop if one node fails |

## Conflicts
last write wins (data loss) · version vectors (detect) · CRDTs (merge) · ask the user

## Majority
A majority of N is `floor(N/2) + 1`. Two majorities always share a member, so two leaders can never both be confirmed in the same term.

## What trips people up
- "We chose CA." Networks fail, so that is not a choice.
- C in CAP is not C in ACID.
- Wall clocks: a machine five seconds ahead wins every last-write-wins conflict.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
