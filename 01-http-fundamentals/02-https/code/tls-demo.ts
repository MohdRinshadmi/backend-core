/**
 * HTTPS end to end: trusted, untrusted, and wrong-hostname connections.
 * Run: npx tsx 01-http-fundamentals/02-https/code/tls-demo.ts
 */
import https from "node:https";
import assert from "node:assert/strict";
import { X509Certificate } from "node:crypto";
import type { TLSSocket } from "node:tls";
import type { AddressInfo } from "node:net";
import { selfSigned } from "./cert.ts";

const { key, cert } = selfSigned("localhost");
const x509 = new X509Certificate(cert);
console.log("subject:", x509.subject, "| names:", x509.subjectAltName, "| valid to:", x509.validTo);

const server = https.createServer({ key, cert, minVersion: "TLSv1.2" }, (_req, res) => {
  res.setHeader("Strict-Transport-Security", "max-age=60");
  res.end("secret data");
});
await new Promise<void>((r) => server.listen(0, r));
const { port } = server.address() as AddressInfo;

function get(options: https.RequestOptions): Promise<string> {
  return new Promise((resolve, reject) => {
    https.get({ host: "localhost", port, agent: false, ...options }, (res) => {
      const socket = res.socket as TLSSocket;
      console.log("connected:", socket.getProtocol(), socket.getCipher().name);
      res.setEncoding("utf8").on("data", resolve);
    }).on("error", (e: NodeJS.ErrnoException) => reject(new Error(e.code)));
  });
}

// 1. We trust this exact certificate, and the name matches
assert.equal(await get({ ca: cert }), "secret data");

// 2. Same server, but nobody we trust vouches for it
await assert.rejects(get({}), /SELF_SIGNED/);
console.log("rejected: untrusted certificate");

// 3. Trusted certificate, but it belongs to a different name
await assert.rejects(get({ ca: cert, servername: "bank.example" }), /ALTNAME_INVALID/);
console.log("rejected: certificate is for localhost, not bank.example");
server.close();
