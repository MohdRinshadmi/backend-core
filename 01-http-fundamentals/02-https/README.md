# Topic 02 — HTTPS

> HTTPS is ordinary HTTP sent through a TLS-encrypted connection. The messages are the same as in Topic 01; the pipe is different.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 10 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

Plain HTTP is a **postcard**: every postal worker can read it, and could rewrite it.

HTTPS is a **sealed box**. Before you send it, the receiver shows you an official ID card (the certificate) signed by an authority you already trust (the CA). The two of you then agree on a key that nobody watching can work out. After that, anyone can see a box travelling between you, but not what is inside.

## What it is and why it exists

Plain HTTP can be read and changed by anyone on the path: café Wi-Fi, an ISP, a compromised router. TLS adds three guarantees:

| Guarantee | Meaning | Provided by |
|---|---|---|
| Confidentiality | Observers cannot read the bytes | Symmetric encryption (AES-GCM, ChaCha20-Poly1305) |
| Integrity | Changed bytes are detected and rejected | The authentication tag in those same ciphers |
| Authentication | You are talking to the real `bank.com` | The certificate and its signature chain |

Encryption without authentication is useless: you could have a perfectly private conversation with the attacker.

## How it works

Asymmetric cryptography is slow but lets strangers agree on a secret. Symmetric cryptography is fast but needs a shared secret first. TLS uses the first to set up the second.

**TLS 1.3 handshake (1 round trip):**

```
Client                                         Server
  ClientHello: ciphers, key share, SNI  ─────►
                                        ◄─────  ServerHello: key share
                                                {Certificate}
                                                {CertificateVerify: signature}
                                                {Finished}
  {Finished} + first HTTP request       ─────►
```

1. Both sides send an ephemeral Diffie–Hellman key share and compute the same secret. It never crosses the wire.
2. The server sends its certificate and signs the handshake with the matching private key, proving it owns the certificate.
3. The client checks the certificate: is the name right, is it within its dates, does the chain lead to a trusted root?
4. Everything after that uses fast symmetric keys derived from the shared secret.

Because the key shares are ephemeral, stealing the server's private key later does not decrypt recorded traffic. That property is **forward secrecy**.

**Certificate chain:** `bank.com` is signed by an intermediate CA, which is signed by a root CA already in your OS or browser. Servers must send the intermediate as well as their own certificate.

**SNI** tells the server which hostname you want before encryption starts, so one IP can serve many certificates. The hostname is therefore visible to observers unless Encrypted Client Hello is in use.

## Code

```bash
# Make a self-signed certificate for local work
openssl req -x509 -newkey rsa:2048 -nodes -keyout key.pem -out cert.pem \
  -days 30 -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost"

# Inspect a real site's certificate and chain
openssl s_client -connect example.com:443 -servername example.com -showcerts </dev/null
```

```ts
import https from "node:https";
import http from "node:http";
import fs from "node:fs";

https.createServer(
  { key: fs.readFileSync("key.pem"), cert: fs.readFileSync("cert.pem"), minVersion: "TLSv1.2" },
  (req, res) => {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    res.end("secure");
  },
).listen(8443);

// Port 80 does one job: send people to HTTPS. Use a fixed host, not the client's Host header.
http.createServer((req, res) => {
  res.writeHead(308, { Location: `https://localhost:8443${req.url}` }).end();
}).listen(8080);
```

## In production

- TLS is usually **terminated** at a load balancer, CDN or Nginx. Traffic behind it is either plain HTTP on a private network or re-encrypted. Zero-trust setups use **mTLS**, where both sides present certificates.
- Automate issuance and renewal with ACME (Let's Encrypt, cert-manager). Expired certificates are a classic self-inflicted outage, so alert on days remaining.
- **HSTS** makes browsers refuse plain HTTP for your domain, closing the gap where the first request could be intercepted. Start with a short `max-age`: browsers remember it and you cannot recall it.
- The handshake costs round trips, not much CPU. Reuse connections and use TLS 1.3. Its 0-RTT mode can be **replayed**, so only allow it for idempotent requests.

## Common mistakes

- Setting `rejectUnauthorized: false` or `NODE_TLS_REJECT_UNAUTHORIZED=0` to silence an error. That removes authentication entirely. Trust the specific CA with the `ca` option instead.
- Leaving out the intermediate certificate. It works in browsers that cached it and fails in curl and servers.
- Assuming HTTPS makes the app secure. It protects the transport, not your SQL queries or access checks.

## Advantages and disadvantages

**Advantages**

- Nobody on the path can read or change the traffic.
- The client knows it reached the real server.
- Required for HTTP/2 in browsers, service workers, secure cookies and passkeys.

**Disadvantages**

- Adds one round trip per new connection with TLS 1.3, and two with TLS 1.2.
- Certificates expire and must be renewed.
- Packet captures become unreadable, so debugging needs other tools.

## When to use it, and when not

**Use it when**

- Always, for anything that crosses a network you do not fully control. Certificates are free.

**Avoid it when**

- Local development on `localhost` is the usual exception. Browsers treat it as a secure context.
- Behind a TLS-terminating proxy, the last hop may be plain HTTP if that network is trusted. Make that a decision, not an accident.

## Interview questions

**Why not use asymmetric encryption for everything?** It is far slower and limited in message size. It is only used to authenticate and agree on a symmetric key.

**What can a network observer still see?** IP addresses, usually the hostname (SNI and DNS), timing and sizes. Not the path, headers, cookies or body.

**What does forward secrecy protect against?** Someone recording traffic today and stealing the server key next year.

## Exercises

1. Run the server above and call it with `curl https://localhost:8443`. Why does it fail, and what is the safe fix?
2. A certificate has `CN=example.com` but no SAN. Will modern browsers accept it?
3. How many round trips happen before the first HTTP byte on a new TCP + TLS 1.3 connection?

<details><summary>Answers</summary>

1. The issuer is not trusted. Use `curl --cacert cert.pem`, not `-k`.
2. No. Names are checked against the Subject Alternative Name list; CN is ignored.
3. Two: one for TCP, one for TLS. The request goes out with the client's Finished message.
</details>

## Summary

HTTPS is HTTP inside TLS. The handshake uses slow asymmetric cryptography to prove the server's identity and agree on a key, then fast symmetric encryption protects the data. You get confidentiality, integrity and authentication. It does not protect you from bugs in your own application.

## Quiz

1. Which three guarantees does TLS give?
2. Which kind of encryption protects the actual data?
3. What does SNI tell the server?
4. Does HTTPS hide the URL path?
5. What makes forward secrecy possible?

<details><summary>Quiz answers</summary>

1. Confidentiality, integrity and authentication.
2. Symmetric.
3. The hostname the client wants, so it can choose a certificate.
4. Yes. The hostname usually stays visible.
5. Ephemeral key shares that are discarded after use.

</details>

## Runnable code

- [code/cert.ts](code/cert.ts): Helper: builds a self-signed certificate in plain Node, so no OpenSSL is needed
- [code/tls-demo.ts](code/tls-demo.ts): A real HTTPS server, and a client that accepts it, rejects an untrusted certificate, and rejects a wrong hostname

---

← [HTTP](../01-http/) · [HTTP Methods](../03-http-methods/) →
