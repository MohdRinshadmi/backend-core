# MFA and Passkeys — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Passkeys for real
Add registration and login to a small site with `@simplewebauthn/server` and `@simplewebauthn/browser`. Support several passkeys per user, with names.

## 2. Complete MFA enrolment
QR code, confirm with the first code, recovery codes, disabling only after re-authentication, and an email for every change.

## 3. Phishing lab
On your own machine, build a proxy that relays a login with TOTP. Show the session cookie being captured. Then repeat it with a passkey.

## 4. Risk-based prompts
Decide when to ask for the second factor from device, location and action. List the failure modes of each signal.
