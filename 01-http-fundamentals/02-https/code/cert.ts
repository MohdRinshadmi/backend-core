/**
 * Builds a self-signed certificate without OpenSSL, to show what is inside one.
 * For local demos only. Real certificates come from a CA.
 */
import { generateKeyPairSync, randomBytes, sign } from "node:crypto";

// DER encoding: every value is [tag, length, content]
function der(tag: number, ...parts: Buffer[]): Buffer {
  const body = Buffer.concat(parts);
  const n = body.length;
  const len = n < 128 ? [n] : n < 256 ? [0x81, n] : [0x82, n >> 8, n & 255];
  return Buffer.concat([Buffer.from([tag, ...len]), body]);
}
const seq = (...p: Buffer[]) => der(0x30, ...p);
const oid = (hex: string) => der(0x06, Buffer.from(hex, "hex"));
const utc = (d: Date) => der(0x17, Buffer.from(d.toISOString().replace(/[-:T]|\.\d+/g, "").slice(2)));

export function selfSigned(hostname: string, days = 1) {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const ecdsaSha256 = seq(oid("2a8648ce3d040302"));
  const name = seq(der(0x31, seq(oid("550403"), der(0x0c, Buffer.from(hostname))))); // CN=hostname
  const san = seq(oid("551d11"), der(0x04, seq(der(0x82, Buffer.from(hostname))))); // subjectAltName: DNS
  const serial = randomBytes(8);
  serial[0] = (serial[0] & 0x7f) | 0x01; // positive, with no leading zero
  const now = Date.now();

  const body = seq(
    der(0xa0, der(0x02, Buffer.from([2]))), // version 3
    der(0x02, serial),
    ecdsaSha256,
    name, // issuer: ourselves, which is what "self-signed" means
    seq(utc(new Date(now - 60_000)), utc(new Date(now + days * 86_400_000))), // valid from, valid to
    name, // subject
    publicKey.export({ type: "spki", format: "der" }), // the public key being vouched for
    der(0xa3, seq(san)),
  );
  const signature = der(0x03, Buffer.from([0]), sign("sha256", body, privateKey));
  const cert = seq(body, ecdsaSha256, signature).toString("base64").replace(/.{64}/g, "$&\n").trimEnd();
  return {
    key: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
    cert: `-----BEGIN CERTIFICATE-----\n${cert}\n-----END CERTIFICATE-----\n`,
  };
}
