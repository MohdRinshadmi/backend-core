# CSP and Security Headers — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. From report to blocking
Take an existing page with at least ten inline scripts. Bring it to a strict CSP without a failure, and write down what each step cost.

## 2. Evaluate reports
Collect a week of reports. Separate browser extensions from real violations, and set an alarm for new addresses.

**Hint:** `blocked-uri` beginning with `chrome-extension:` or `moz-extension:` can be ignored.

## 3. A nonce at the edge
A CDN delivers a cached page. Write an edge function that replaces a placeholder with a new nonce, in the header and in the HTML.

## 4. Attack your policy
Find a way past `script-src 'self'` in an application with uploads or JSONP.

**Hint:** everything that comes from your own domain is `'self'`. Including what users upload.
