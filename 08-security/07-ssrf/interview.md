# Server-Side Request Forgery (SSRF) — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is SSRF?
2. Which functions are typically affected?
3. Why is the metadata service a target?

## Intermediate

4. Why is a list of forbidden addresses not enough?
5. How do redirects play a part?
6. How do you protect webhooks of customers?

## Advanced

7. Explain DNS rebinding and the remedy.
8. Which measures do you take outside the code?
9. What is blind SSRF, and how do you notice it?

---

## Answer sketches

<details><summary>Show</summary>

**1.** The attacker chooses a target, and the server sends the request, with its place in the network and its rights.

**2.** Webhooks, import from a URL, link previews, PDF creation, and anything that follows addresses from foreign documents.

**3.** It is reachable from every server without a login, and can give out access keys for the cloud.

**4.** Numbers, hex, IPv6, own domains, redirects and rebinding all lead there without containing the forbidden text.

**5.** The checked address is harmless and answers with a redirect to an internal one. So follow it yourself, with a new check.

**6.** Only HTTPS, check the resolved address and connect to exactly that, no redirects, short time limit, do not show the answer, and send from a separate network.

**7.** The attacker's DNS gives alternating answers with a very short TTL. Check and connection see different addresses. Resolve once and use the result.

**8.** Outgoing firewall, egress proxy, separate service without internal access, IMDSv2, few rights for the server's role, and login for internal services.

**9.** The attacker does not see the answer, but effects, duration, or a hit on their own server. You notice it through logs of outgoing connections: unusual targets, many failures, requests to private addresses.

</details>
