# Same-Origin Policy and CORS — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is an origin?
2. What does the same-origin policy do?
3. What is CORS for?

## Intermediate

4. When does the browser send a preflight?
5. What do you have to bear in mind with cookies?
6. Why does it work in Postman but not in the browser?

## Advanced

7. Does CORS protect against CSRF?
8. What is dangerous about sending back any origin?
9. How do you reduce the cost of preflights?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Scheme, host and port together.

**2.** A page may only read answers from its own origin. Sending and embedding remain largely possible.

**3.** So that a server can allow certain foreign origins to read.

**4.** For methods other than GET, HEAD and POST, for headers of its own such as `Authorization`, and for content types such as JSON.

**5.** Name the exact origin, set `Allow-Credentials`, and use `credentials: "include"` in the client. The cookie also has to be allowed for that site by its `SameSite`.

**6.** CORS is enforced by the browser. Postman, curl and servers do not know the rule.

**7.** No. Simple requests arrive, and only the answer is not readable. Demanding JSON forces a preflight and helps a little, but real protection is a token or checking the origin.

**8.** Together with `Allow-Credentials`, any page can read the data of a logged-in user. That is as if there were no same-origin policy.

**9.** Set `Max-Age`, use one origin through a proxy, and answer `OPTIONS` at the edge.

</details>
