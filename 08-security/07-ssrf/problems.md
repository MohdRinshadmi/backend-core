# Server-Side Request Forgery (SSRF) — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. An egress proxy
Write a small proxy with `CONNECT` through which all outgoing requests run. It checks addresses, logs, and has a list per service.

**Hint:** TLS stays intact from end to end. The proxy sees only host and port.

## 2. PDF from HTML
Users design invoices in HTML, and a headless browser turns them into PDF. Prevent it from loading internal addresses and files, also from JavaScript and by redirect.

## 3. Find all places
Search a code base for every place where an address from outside ends up in a request. Write a CodeQL or Semgrep rule for it.

## 4. A lab
Three containers: an application with "import a picture", an internal admin service, and a fake metadata service. Attack it, repair it on two levels, and prove that each one is enough on its own.
