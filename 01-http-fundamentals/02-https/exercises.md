# HTTPS — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. See it

1. Run `curl -vI https://example.com`. Write down the TLS version, the certificate issuer and the expiry date.
2. In your browser, open the certificate of any site. How many certificates are in the chain, and what is the role of each?
3. Why does `curl http://example.com` need only one round trip before the request, but HTTPS more?

## B. Build it

4. Run the script in `code/`. Remove the `ca` option from the first request. What error do you get?
5. Why does the script's third request fail even though the CA is trusted?
6. Add a port-80 server that redirects to HTTPS. Which status code keeps a POST a POST?
7. Add an HSTS header. What happens if you set `includeSubDomains` while one old subdomain supports only HTTP?

## C. Reason about it

8. A colleague fixes a certificate error with `rejectUnauthorized: false`. Describe the attack this allows.
9. An attacker records your traffic for a year, then steals your server's private key. Can they decrypt the recordings?
10. Your site uses a CDN. Who can read the decrypted traffic?
