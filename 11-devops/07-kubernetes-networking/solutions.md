# Kubernetes Networking — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Every client opened its connection before the scale-up and never closes it. kube-proxy only chooses at connection time, so all requests keep going to the first three pods.

**2.** `payments.billing` has one dot, fewer than 5, so search domains come first: `payments.billing.default.svc.cluster.local` fails, `payments.billing.svc.cluster.local` succeeds. `api` succeeds at the first suffix.

**3.** The egress rule only allows db, and DNS is denied. The name `db` cannot be resolved, so no connection is even attempted.

## B. Build

**4.** Connections are recycled every 10 minutes, but the window is only 3 minutes after the scale-up, so only a part of the connections have moved: the share is well below 50%. The shorter the age, the faster the balance, at the cost of more reconnects.

**5.** `api` (0 dots): 2. `payments.billing` (1 dot): 4. `api.stripe.com` (2 dots ≥ 2): tried as is first: 2. With a trailing dot: 2. Short names still work.

**6.** `/api/v2/orders` → api-v2 (longest matching prefix). `/api/v20` → api, because `v20` is a different segment than `v2`.

**7.** In namespace `shop`: `podSelector: { matchLabels: { app: api } }`, ingress from one entry combining `namespaceSelector: { matchLabels: { kubernetes.io/metadata.name: web } }` and `podSelector: { matchLabels: { role: frontend } }`, port 3000. Both selectors in one entry means AND.

## C. Reason

**8.** Long-lived connections from callers: gRPC, HTTP/2 or keep-alive pools. Check the callers' protocol and connection reuse, and limit connection age or balance per request.

**9.** CoreDNS overloaded by ndots lookups (look at its latency and error rate), connection or port exhaustion on the node (SNAT), or a NetworkPolicy change. Check DNS timing inside a pod first.

**10.** Which problem exactly: per-request balancing, mTLS, retries, metrics? Who operates and upgrades it? What latency and memory does a sidecar add per pod? Lighter options: Linkerd, or the needed features in libraries and OpenTelemetry (Module 12, Topic 08).
