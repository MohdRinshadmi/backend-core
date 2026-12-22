# Module 08 — Security

Security is not a feature that you add at the end. It is the question, asked at every step: what happens if somebody does this on purpose? This module covers the attacks that really happen to web backends, and the defence that fits each one.

**Before you start:** Module 01, Topics 02 (HTTPS) and 10 (Cookies), and all of Module 02. Logging in is covered there. Here it is about everything that can go wrong afterwards.

**By the end you can:** find the weak points of a design before it is built, prevent injection, XSS, CSRF and SSRF, set up CORS and CSP on purpose rather than by trial and error, test access rules automatically, and handle keys, secrets and dependencies safely.

The scripts attack only themselves: small servers on your own machine, made for this purpose. Try these techniques only on systems that belong to you, or where you have written permission.

Every topic folder has the same files: the lesson (`README.md`), `notes.md`, `cheatsheet.md`, `exercises.md`, `solutions.md`, `problems.md`, `interview.md`, `resources.md` and `code/`.

## Topics (in order)

| # | Topic | Runnable code |
|---|-------|---------------|
| 01 | [Threat Modeling](01-threat-modeling/) | yes |
| 02 | [Injection](02-injection/) | yes |
| 03 | [Cross-Site Scripting (XSS)](03-xss/) | yes |
| 04 | [CSP and Security Headers](04-csp-and-security-headers/) | yes |
| 05 | [Same-Origin Policy and CORS](05-cors/) | yes |
| 06 | [Cross-Site Request Forgery (CSRF)](06-csrf/) | yes |
| 07 | [Server-Side Request Forgery (SSRF)](07-ssrf/) | yes |
| 08 | [Broken Access Control](08-broken-access-control/) | yes |
| 09 | [Dangerous Input](09-dangerous-input/) | yes |
| 10 | [Encryption and TLS in Practice](10-encryption-and-tls/) | yes |
| 11 | [Secrets Management](11-secrets/) | yes |
| 12 | [Dependencies and the Supply Chain](12-dependencies/) | yes |

← [Course index](../README.md)
