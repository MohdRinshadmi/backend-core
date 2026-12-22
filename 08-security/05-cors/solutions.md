# Same-Origin Policy and CORS — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** `text/plain` is simple, so it is sent at once. `application/json` triggers a preflight, and since the server does not allow the origin, the real request is not sent.

**2.** (a) same site, different origin. (b) Different origin. By today's rules also a different site, because the scheme counts. (c) Same site, different origin. (d) Neither.

**3.** The rule protects users with a browser, where cookies of many sites lie side by side. Node has no such user.

## B. Build

**4.** As in the cheat sheet. Test also that a foreign origin gets *no* `Allow-Origin`, and that `Vary` is always there.

**5.** Parse: `const u = new URL(origin); u.protocol === "https:" && u.hostname.endsWith(".preview.example")`. The dot at the beginning matters. And only if strangers cannot get a subdomain there.

**6.** `Access-Control-Expose-Headers: RateLimit-Remaining`.

**7.** The preflight for each kind of request disappears, at least the first time within `Max-Age`.

## C. Reason

**8.** If `Allow-Credentials` is set as well, every page can read the data of logged-in visitors. Enter the missing origin in the list instead.

**9.** Not for this reason. The browser does not add the token by itself, so a foreign page does not have it. Still, allow only what is needed.

**10.** The users', first of all: for them any page can read along. The bank can limit the damage, with `SameSite` cookies and by checking `Sec-Fetch-Site`, since the server then refuses the request itself.
