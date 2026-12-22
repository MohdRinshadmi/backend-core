# MFA and Passkeys — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is multi-factor authentication?
2. How does an authenticator app work offline?
3. What is a passkey?

## Intermediate

4. Why is SMS the weakest second factor?
5. Where do you keep TOTP secrets?
6. How do you prevent a TOTP code from being replayed?

## Advanced

7. How does WebAuthn prevent phishing?
8. Synced or device-bound passkeys?
9. What is MFA fatigue and how do you stop it?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Proving identity with two or more factors of different kinds.

**2.** It calculates the code from a stored secret and the clock.

**3.** A key pair for one website, unlocked by a device PIN or biometric, that replaces the password.

**4.** SIM swapping, interception and phishing. It also costs money.

**5.** Encrypted in the database, with the key in a KMS. They cannot be hashed, because you need the value.

**6.** Store the last accepted time step and refuse anything not newer.

**7.** The browser puts the real origin into the signed data and offers only credentials for that domain. A fake domain has none.

**8.** Synced ones survive losing a device, and depend on the security of the platform account. Device-bound ones suit high-security use.

**9.** Flooding the user with push requests until they approve one. Use number matching, rate limits, and phishing-resistant methods.

</details>
