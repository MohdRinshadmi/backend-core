# MFA and Passkeys — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run the script and add the printed secret to an authenticator app. Do the codes match?
2. Classify: PIN, fingerprint, hardware key, code from an email, date of birth.
3. How many codes are valid at any moment with ±1 step, and what is the chance of one random guess?

## B. Build

4. Limit attempts: lock the second step after 5 wrong codes.
5. Generate ten recovery codes and store them safely.
6. Why does `verify` return the counter instead of `true`?
7. Design the login state between password and code.

## C. Reason

8. An attacker builds a copy of your site that forwards everything to the real one live. Which methods survive?
9. Someone phones support: "I lost my phone, please switch off MFA." What should the process be?
10. Your database leaks. Compare the damage for TOTP secrets and passkeys.
