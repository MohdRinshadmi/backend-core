# Encryption and TLS in Practice — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 08-security/10-encryption-and-tls/code/encryption.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [encryption.ts](encryption.ts) | AES-GCM with context, three classic mistakes, envelope encryption with a change of key, searching encrypted data, and mTLS |
