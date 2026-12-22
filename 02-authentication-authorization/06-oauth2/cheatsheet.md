# OAuth 2 — Cheat Sheet

```
GET /authorize?response_type=code&client_id=…&redirect_uri=…&scope=…
    &state=<random>&code_challenge=<S256 of verifier>&code_challenge_method=S256

POST /token    (application/x-www-form-urlencoded)
grant_type=authorization_code&code=…&redirect_uri=…&client_id=…&code_verifier=…
→ {"access_token":"…","token_type":"Bearer","expires_in":600,"refresh_token":"…"}
```

| Client | Grant |
|---|---|
| Web, SPA, mobile | Authorization code + PKCE |
| Service to service | Client credentials |
| TV, CLI | Device code |
| Renewal | Refresh token |

| Error | Usual cause |
|---|---|
| `redirect_uri_mismatch` | Not registered exactly like that |
| `invalid_grant` | Code expired, used twice, or wrong verifier |
| `invalid_client` | Wrong client ID or secret |
| `invalid_scope` | Scope not permitted for this client |

```ts
const challenge = createHash("sha256").update(verifier).digest("base64url");
```
