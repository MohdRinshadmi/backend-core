# Encryption and TLS in Practice — Cheat Sheet

```ts
// layout: version (1) | nonce (12) | tag (16) | content
function seal(v: number, key: Buffer, plain: Buffer, context: string) {
  const nonce = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, nonce).setAAD(Buffer.from(context));
  const body = Buffer.concat([c.update(plain), c.final()]);
  return Buffer.concat([Buffer.from([v]), nonce, c.getAuthTag(), body]);
}
function open(keys: Map<number, Buffer>, s: Buffer, context: string) {
  const d = createDecipheriv("aes-256-gcm", keys.get(s[0])!, s.subarray(1, 13), { authTagLength: 16 })
    .setAAD(Buffer.from(context)).setAuthTag(s.subarray(13, 29));
  return Buffer.concat([d.update(s.subarray(29)), d.final()]);     // throws if changed
}
```

```nginx
ssl_protocols TLSv1.2 TLSv1.3;
```

```bash
openssl s_client -connect shop.example:443 -servername shop.example </dev/null 2>/dev/null | openssl x509 -noout -dates -issuer
openssl rand -base64 32                                     # a key
psql "host=db sslmode=verify-full sslrootcert=ca.pem"       # really check the certificate
```

| Goal | Building block |
|---|---|
| Password | Argon2id |
| Data | AES-256-GCM |
| Webhook, cookie | HMAC-SHA-256 |
| Signature for others | Ed25519 |
| Key from a password | scrypt, Argon2id |
| Several keys from one | HKDF |
