# Server-Side Request Forgery (SSRF) — Cheat Sheet

```ts
import { BlockList, isIP } from "node:net";
import dns from "node:dns";
import https from "node:https";

const internal = new BlockList();
for (const [net, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.168.0.0", 16], ["224.0.0.0", 4], ["240.0.0.0", 4]] as const) internal.addSubnet(net, bits);
const isPublic = (ip: string) => isIP(ip) === 4 && !internal.check(ip);     // IPv4 only, to keep it simple

function get(url: URL) {
  if (url.protocol !== "https:" || url.port || url.username) throw new Error("not allowed");
  if (isIP(url.hostname.replace(/[[\]]/g, ""))) throw new Error("not allowed");   // lookup is not called for these
  return https.get(url, {
    agent: false, signal: AbortSignal.timeout(5000),
    lookup: (host, options, done) => dns.lookup(host, { all: true, family: 4 }, (err, all) => {
      if (err || !all.length || !all.every((a) => isPublic(a.address))) return done(err ?? new Error("not allowed"), "", 4);
      if (options.all) done(null, all); else done(null, all[0].address, 4);
    }),
  });   // https.get does not follow redirects
}
```

```bash
# AWS: switch off the old metadata service
aws ec2 modify-instance-metadata-options --instance-id i-… --http-tokens required --http-put-response-hop-limit 1
```

| Test address | Must be refused |
|---|---|
| `http://2130706433/` `http://0x7f.1/` | Number, hex |
| `http://[::1]/` `http://[::ffff:10.0.0.1]/` | IPv6 |
| `http://localhost.` | Dot at the end |
| A public address with `302` to `http://127.0.0.1/` | Redirect |
