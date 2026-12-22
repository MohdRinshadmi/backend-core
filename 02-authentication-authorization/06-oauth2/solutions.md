# OAuth 2 — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** `start` = 1, `authorize` = 2–4, `callback` = 5, `token` = 6.

**2.** They are query parameters of the first redirect. `code_challenge` is present when the site uses PKCE.

**3.** The browser's URL is exposed in history, logs and `Referer` headers. A code alone is useless and expires quickly.

## B. Build

**4.** The attacker sends you their callback link. Your session is now linked to the attacker's account, and anything you upload goes to them.

**5.** Redirect to `github.com/login/oauth/authorize`, handle the callback, POST to `/login/oauth/access_token` with `Accept: application/json`, then call `api.github.com/user`.

**6.** Request a token, remember `expires_in`, and renew about a minute before expiry. Share one in-flight request between callers.

**7.** `if (!token.scope.split(" ").includes("orders:read")) return 403`, followed by the ownership check for the user.

## C. Reason

**8.** Anyone can extract it from the app package. Treat it as public. PKCE is what protects the flow.

**9.** The attacker uses `redirect_uri=https://app.com/go?to=https://evil.com`, and the code is forwarded to evil.com. Exact matching stops this.

**10.** A narrow scope such as `drive.file`, requested when the user saves.
