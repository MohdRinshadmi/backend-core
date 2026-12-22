# HTTPS — Cheat Sheet

```
Port 443 · TLS 1.3 = 1 RTT, TLS 1.2 = 2 RTT, both after TCP's 1 RTT

Asymmetric (slow)  → prove identity, agree on a key
Symmetric  (fast)  → encrypt the data
```

| Symptom | Likely cause |
|---|---|
| `SELF_SIGNED_CERT_IN_CHAIN`, `DEPTH_ZERO_SELF_SIGNED_CERT` | CA not trusted by this client |
| `UNABLE_TO_VERIFY_LEAF_SIGNATURE` | Server did not send the intermediate |
| `CERT_HAS_EXPIRED` | Renewal failed |
| `ERR_TLS_CERT_ALTNAME_INVALID` | Hostname not in the SAN list |

```bash
curl -vI https://example.com                        # handshake details
curl --cacert ca.pem https://localhost:8443         # trust one CA, safely
openssl s_client -connect host:443 -servername host -showcerts </dev/null
openssl x509 -in cert.pem -noout -dates -subject -ext subjectAltName
```
