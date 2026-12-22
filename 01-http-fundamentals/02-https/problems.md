# HTTPS — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Certificate expiry monitor
Write a script that takes a list of hostnames, connects to each, and prints the days left. Exit with code 1 if any has fewer than 21.

**Hint:** `tls.connect(...)`, then `socket.getPeerCertificate().valid_to`.

## 2. Mutual TLS
Make the server require a client certificate and read the client's name from it.

**Hint:** server options `requestCert: true, rejectUnauthorized: true, ca`, then `req.socket.getPeerCertificate()`.

## 3. Measure the handshake
Compare 100 HTTPS requests on new connections with 100 on one kept-alive connection, against a server far from you. Explain the gap in round trips.

## 4. Rotate a certificate with no downtime
Replace a running server's certificate without restarting it.

**Hint:** `server.setSecureContext()`.
