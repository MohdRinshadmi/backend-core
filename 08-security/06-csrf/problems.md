# Cross-Site Request Forgery (CSRF) — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. One protection for many services
Twenty services behind one gateway, three of them with exceptions. Where does the check belong, and how do you notice if somebody bypasses it?

## 2. Report first
Introduce the check in an old application without breaking anything. Log for two weeks what would be refused, and decide for each case.

**Hint:** group by route, `Sec-Fetch-Site` and browser. Watch out for partners who send forms to you.

## 3. Forged JSON
Build a form that sends valid JSON to an API which does not check the `Content-Type`.

**Hint:** `enctype="text/plain"` sends `name=value`. Where do you hide the equals sign?

## 4. Subdomain taken over
A DNS record of yours points to a cloud service that was cancelled long ago. Somebody registers the name there. What can they do with your cookies, with CORS and with CSRF? Write a check that finds such records.
