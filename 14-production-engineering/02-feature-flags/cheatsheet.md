# Feature Flags — Cheat Sheet

```ts
// bucketing
import { createHash } from "node:crypto";
const bucket = (flag: string, id: string) => createHash("sha256").update(`${flag}:${id}`).digest().readUInt32BE(0) % 10_000;
const inRollout = (flag: string, id: string, pct: number) => bucket(flag, id) < pct * 100;

// OpenFeature (vendor-neutral API)
import { OpenFeature } from "@openfeature/server-sdk";
await OpenFeature.setProviderAndWait(provider);          // LaunchDarkly, Unleash, Flagsmith, flagd...
const client = OpenFeature.getClient();
const on = await client.getBooleanValue("new-checkout", false /* safe default */, { targetingKey: user.id, plan: user.plan });
```

| Kind | Lifetime | Rule |
|---|---|---|
| Release | days–weeks | owner + expiry, delete at 100% |
| Ops / kill switch | long | test it regularly |
| Experiment | until significant | one metric, decided up front |
| Permission | long | often belongs in product data / authz |

| Bucket by | When |
|---|---|
| user ID | most features |
| account / org ID | B2B: whole team sees the same |
| device / anonymous ID | logged-out traffic |

Rollout: 1% → 5% → 25% → 50% → 100%, watch errors, latency and a business metric at each step.

Checklist: local evaluation · safe default · flag key in hash · audit log · changes on dashboards · removal ticket created with the flag.
