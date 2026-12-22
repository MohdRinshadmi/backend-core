# Single Sign-On — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run the script. How many times does the user type a password for two applications?
2. Why does each application keep its own session rather than asking the IdP every time?
3. In which browser location is the IdP's cookie stored, and can App A read it?

## B. Build

4. In the script, what stops App B from accepting a proof made for App A?
5. Add single logout by back-channel.
6. Map groups to roles: `acme-admins` → admin, everyone else → member.
7. Choose the IdP from the email address a user types.

## C. Reason

8. An employee is fired at 9:00 and disabled in the IdP. Their app session lasts 30 days. When do they lose access?
9. Tenant Evil configures its own IdP, which asserts `ceo@acme.com`. What must your app do?
10. Everyone must use SSO, and the customer's IdP configuration breaks. How does anyone get in to fix it?
