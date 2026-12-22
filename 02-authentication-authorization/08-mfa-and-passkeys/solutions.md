# MFA and Passkeys — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Yes, if both clocks are right. The account disappears with the script, so delete it from the app afterwards.

**2.** Know; are; have; have (access to the mailbox, so as weak as the mailbox); know, and a poor one, since it is not secret.

**3.** Three, so 3 in 1,000,000.

## B. Build

**4.** Count in the limited login state, not on the account. Then an attacker without the password cannot lock anyone out.

**5.** `randomBytes(10).toString("hex")` each, show them once, store SHA-256, delete on use. Email the user when one is used.

**6.** The caller must save it as `lastUsed`, so the same code is refused next time.

**7.** A separate short-lived session with one permission, "submit second factor". After success, create a new session with a new ID.

## C. Reason

**8.** Only passkeys and security keys. Password, SMS and TOTP are forwarded and work for the attacker.

**9.** Recovery codes first. Otherwise verify identity through a separate channel, wait, for example, 24 hours, notify every known contact address, and log it.

**10.** Whoever can also decrypt the TOTP secrets can produce codes for ever. The public keys of passkeys are useless to them.
