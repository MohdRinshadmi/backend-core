# CSP and Security Headers — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** It has no nonce. The injected text cannot contain the right value.

**2.** The next answer has a new one. The browser compares only with the header of this answer.

**3.** Yes. `frame-ancestors` is not covered by `default-src`, and has to be set separately.

## B. Build

**4.** Create the value per request and store it in `res.locals.nonce`. Set the headers before any route runs, so that error pages have them too.

**5.** Group by rule and blocked address, remove query strings, and limit the number per minute. Attackers can send reports as well.

**6.** Request a list of pages and run `audit` from the script. Include a 404 page.

**7.** `sha256` of the exact content between the tags, including spaces, as base64: `script-src 'sha256-…' 'sha256-…'`. Calculate it in the build.

## C. Reason

**8.** With `strict-dynamic` it can load everything it wants. Technically it works, but whoever has access to the tag manager can run scripts on your page. Limit it to pages without sensitive data, and control access with MFA.

**9.** Browsers refuse the connection, and users have no button to continue. So monitor expiry dates, and start with a short `max-age`.

**10.** Hashes in place of nonces, for pages that are the same for everyone. Or let the CDN insert a nonce at the edge for each answer.
