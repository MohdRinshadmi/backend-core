# API Keys and Service Authentication — Cheat Sheet

| Method | Secret sent? | Protects integrity | Typical life |
|---|---|---|---|
| API key | yes | no | Months |
| HMAC | no | yes | Months |
| Client credentials | Only to the issuer | no | Minutes to 1 hour |
| mTLS | no | yes, by TLS | Hours to days |
| Workload identity | no | no | Minutes to hours |

```ts
const key = `acme_live_${randomBytes(32).toString("base64url")}`;      // show once
const row = { prefix: key.slice(0, 14), hash: createHash("sha256").update(key).digest("hex"), scopes: ["orders:read"] };
```

```bash
curl -H "Authorization: Bearer $API_KEY" https://api.example.com/v1/orders
curl -d grant_type=client_credentials -u "$ID:$SECRET" https://auth.example.com/token
curl --cert client.pem --key client-key.pem https://internal.example.com
```

**A key leaked?** Revoke → issue new → read the audit log → find other uses → add secret scanning.
