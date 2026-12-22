# Server-Side Request Forgery (SSRF) — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Only the direct one. All the others either do not contain the forbidden text or get to the bad address later.

**2.** `127.0.0.1`. The parser knows all spellings of IPv4. It is therefore better than any regular expression of your own.

**3.** Because of rebinding. The name gives the good address first, and the bad one the next time.

## B. Build

**4.** `AbortSignal.timeout`, count bytes while reading and stop when there are too many (do not trust `Content-Length`), and check the content type. For pictures also decode them.

**5.** `host === "partner.example" || host.endsWith(".partner.example")`, with the dot. Then check the resolved address anyway, since a partner's DNS can be wrong as well.

**6.** Use the same function for page and picture. Do not embed the picture's address in your page, or the foreign server sees your users' IP addresses. Fetch and deliver it yourself.

**7.** A table with address and expectation. Let DNS be passed in as a parameter, so that no network is needed.

## C. Reason

**8.** Yes. It is a port scanner for your internal network. With duration and status, one learns quite a lot.

**9.** Your server cannot reach their office anyway. `192.168.1.50` would be an address in *your* network. They need a public address or a tunnel.

**10.** Block outgoing traffic to private ranges and the metadata service at the network level. That works for all places in the code at once. Then repair the code.
