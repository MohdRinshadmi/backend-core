# HTTPS — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. See it

**1.** Look for the `SSL connection using`, `issuer:` and `expire date:` lines. The exact text depends on the TLS library curl was built with.

**2.** Usually three: the site's own (leaf), an intermediate CA, and a root CA. The root is already in your trust store, so the server does not need to send it.

**3.** Plain HTTP needs only the TCP handshake. HTTPS adds the TLS handshake: one more round trip with TLS 1.3, two with 1.2.

## B. Build it

**4.** `DEPTH_ZERO_SELF_SIGNED_CERT`. The certificate is valid in form, but no trusted authority vouches for it.

**5.** It connects under the name `bank.example`, which is not in the certificate's SAN list. Trusting a CA is not enough; the name must match too.

**6.** `308`. With `301`, browsers may change the method to GET.

**7.** Browsers refuse to open that subdomain until the `max-age` runs out. Check every subdomain first.

## C. Reason about it

**8.** Anyone on the path can present their own certificate, decrypt everything, and forward it to the real server. The traffic is encrypted, but to the attacker.

**9.** Not with TLS 1.3, or 1.2 with ECDHE. The session keys came from ephemeral values that were never stored. With the old RSA key exchange they could.

**10.** The CDN, because it terminates TLS, and your own servers.
