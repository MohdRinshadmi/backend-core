# Encryption and TLS in Practice — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** The context is included in the tag. With another context, the calculated tag does not match, and `final()` throws.

**2.** With CTR the content is linked to a key stream by XOR. If you flip a bit in the result, the same bit flips in the text. The attacker only has to know what is in which place.

**3.** (a) Argon2id, (b) HMAC, (c) AES-GCM, (d) HMAC over path and expiry time, (e) SHA-256 against errors in transmission, and a signature against forgery.

## B. Build

**4.** The first byte selects the key from a `Map`. Include it in the AAD as well, so that nobody can exchange it.

**5.** `WHERE key_version < 2 ORDER BY id LIMIT 500`, in a loop. That query continues correctly after each interruption. Destroy the old key only when the number is zero, and the backups have been taken into account.

**6.** You only know at the end whether the tag is right, but you would already have passed on data. So divide it into blocks of e.g. 64 kB, each with its own tag and its number in the context, and mark the last one. Tink calls this *streaming AEAD*.

**7.** `tls.connect`, then `getPeerCertificate().valid_to`. Run it daily, from outside, for every host name.

## C. Reason

**8.** At which level? If it is only the disk, then every query through the application or a stolen login still gives plain text. And where is the key?

**9.** A fingerprint of the entire name: only exact hits, reveals which rows are equal. Fingerprints of parts: more flexible, reveals more. Decrypt and search in memory: reveals nothing, only suitable for small amounts.

**10.** Add the CA of the test environment with `ca` or `NODE_EXTRA_CA_CERTS`. The switched-off check will otherwise end up in production one day.
