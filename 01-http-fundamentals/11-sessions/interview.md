# Sessions — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a session?
2. Cookie versus session?
3. What happens on logout?

## Intermediate

4. What is session fixation?
5. Where do you store sessions with ten servers?
6. Why two timeouts?

## Advanced

7. How would you revoke all sessions of one user quickly?
8. How do you migrate a session store with no logouts?
9. Sessions or JWTs for a new web app?

---

## Answer sketches

<details><summary>Show</summary>

**1.** State kept on the server about one user, found through a random ID in a cookie.

**2.** The cookie is the carrier in the browser. The session is the data on the server.

**3.** The server deletes the session and tells the browser to drop the cookie.

**4.** The attacker makes the victim use an ID the attacker knows, then waits for the victim to log in. A new ID at login defeats it.

**5.** In a shared store, usually Redis with expiry.

**6.** Idle protects unattended devices. Absolute limits how long a stolen session can be kept alive.

**7.** Keep an index of session IDs per user, or a per-user version number that is stored in the session and compared on each request.

**8.** Write to both, read from the new store with fallback to the old, and remove the old one after the longest session lifetime.

**9.** Sessions by default: simpler, smaller and revocable. Use short-lived tokens between services.

</details>
