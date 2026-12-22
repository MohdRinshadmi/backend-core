# OAuth 2 — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Give a limited key, not the password.

## The flow in six steps
1. App creates `verifier` and `state`.
2. Browser goes to `/authorize` with the challenge.
3. User logs in and consents.
4. Browser returns with `code` and `state`.
5. App checks `state`, sends `code` + `verifier` to `/token`.
6. App receives tokens.

## Front channel or back channel
| | Front (browser redirect) | Back (server to server) |
|---|---|---|
| Visible to | Address bar, history, logs | Only both servers |
| Carries | Code, state | Tokens, verifier, secret |

## Public or confidential client
- **Public** (SPA, mobile, CLI): cannot keep a secret. PKCE is essential.
- **Confidential** (server): has a secret, and should use PKCE as well.

## What trips people up
- Scope limits the **app**. User permissions still apply.
- A code works once and for about a minute.
- The redirect URI must match exactly, including the final slash.
- The implicit and password grants are obsolete.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
