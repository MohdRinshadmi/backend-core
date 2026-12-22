# Cookies — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Explore

**1.** Often analytics and preference cookies, which scripts need to read. The session cookie should have it. If not, that is a finding.

**2.** `HttpOnly` cookies are hidden from scripts.

**3.** Domain, subdomain flag, path, secure flag, expiry, name, value. `HttpOnly` cookies are marked with `#HttpOnly_`.

## B. Build

**4.** `unsign` returns null. The signature was made for a different value, and without the secret you cannot make a new one.

**5.** `res.setHeader("Set-Cookie", [a, b])`. Never join them with a comma: `Expires` values contain commas.

**6.** `theme=dark; Path=/; Max-Age=31536000; Secure; SameSite=Lax`. If client scripts switch the theme they must be able to read it. It is not secret.

**7.** `const theme = jar.theme === "dark" ? "dark" : "light"`. It is user input like any other.

## C. Reason

**8.** The signature stays valid for ever, so whoever has it stays logged in. Put an issue time inside the signed value, or use server sessions you can delete.

**9.** Set a cookie with `Domain=example.com` that your app will receive. That enables session fixation. `__Host-` prefixed names prevent it.

**10.** The cookie is third-party there. It needs `SameSite=None; Secure`, and many browsers block or partition it anyway. Open the login in a top-level page.
