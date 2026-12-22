# Password Hashing — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Slow + salted + one-way. Compare hashes, never passwords.

## The stored string
```
scrypt$32768$8$1$<salt>$<hash>
  │      │   │ │    │      └ result
  │      │   │ │    └ random per user
  │      └───┴─┴ cost parameters, stored so they can change later
  └ algorithm
```

## Which attack does each part stop?
| Part | Stops |
|---|---|
| Slow function | Trying billions of guesses |
| Memory-hard | Cheap GPU and ASIC attacks |
| Salt | Precomputed tables; cracking all users at once |
| Pepper | Cracking from a database leak alone |
| Rate limit | Online guessing |
| Breach list | Credential stuffing with known passwords |

## What trips people up
- bcrypt ignores everything after 72 bytes.
- Use the async version, or logins block your whole server.
- Returning early for unknown users reveals which emails exist.
- Normalise Unicode (NFKC), since the same letter can have two encodings.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
