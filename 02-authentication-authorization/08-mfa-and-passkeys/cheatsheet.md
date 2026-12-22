# MFA and Passkeys — Cheat Sheet

```
otpauth://totp/Issuer:account?secret=BASE32&issuer=Issuer&digits=6&period=30
```

```ts
// Browser: register, then log in with a passkey (options come from your server)
await navigator.credentials.create({ publicKey: creationOptions });
await navigator.credentials.get({ publicKey: requestOptions });
```

| Check on passkey login | Why |
|---|---|
| Challenge is the one I issued, once | Replay |
| Origin and RP ID are mine | Phishing |
| Signature matches the stored public key | Identity |
| User verification flag | PIN or biometric was used |

| Recovery option | Note |
|---|---|
| Codes, shown once, stored hashed | Single use |
| A second passkey | Best experience |
| Identity check by staff | With delay and notification |
