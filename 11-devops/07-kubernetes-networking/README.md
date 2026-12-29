# Topic 07 — Kubernetes Networking

> Pods come and go with new addresses every time. Networking in Kubernetes is the art of giving changing things stable names.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 10 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

**A hospital's phone system.**

Doctors change shifts, but the number for "cardiology" stays the same (**Service**). The switchboard connects each *call* to a doctor who is on duty (**kube-proxy**). If a caller never hangs up, they keep talking to the same doctor all day, even when three more doctors start their shift (**keep-alive imbalance**).

Inside the hospital, you dial "cardiology". From outside, you need the full number. And if you dial an outside number as a short one, the switchboard first tries "cardiology-ward-3", "cardiology-building-B", and only then the outside line (**DNS search domains**).

At the main entrance, a receptionist sends visitors to the right ward by the sign on their letter (**Ingress**). And some wards only let in staff with the right badge (**NetworkPolicy**).

## The pod network

Every pod gets its own IP address, and every pod can reach every other pod directly, across nodes, without NAT. A **CNI plugin** (Calico, Cilium, the cloud's own) builds this network.

But a pod's IP changes each time it is recreated, and there are many pods per app. So nobody should call pod IPs.

## Services

A Service gives a set of pods (chosen by label, Topic 04) one stable name and one virtual IP:

| Type | Reachable from | Used for |
|---|---|---|
| **ClusterIP** (default) | Inside the cluster | Service-to-service calls |
| **NodePort** | A port on every node | Rarely directly, a building block |
| **LoadBalancer** | A cloud load balancer with a public or private IP | Exposing one service, or the ingress controller |
| **Headless** (`clusterIP: None`) | DNS returns the pod IPs themselves | StatefulSets, client-side load balancing |
| **ExternalName** | DNS alias to an outside name | Giving an external database a cluster name |

The virtual IP belongs to no machine. **kube-proxy** (or eBPF in Cilium) on every node rewrites packets to that IP into packets to one of the ready pods. It does this **once per connection**.

## Connections, not requests

From the script: 30 clients with keep-alive connections, 3 pods scaled to 6:

| Balancing | Traffic to the 3 new pods |
|---|---|
| Per connection (a Service) | **0%** |
| Per connection, server closes connections after 60 s | 55% |
| Per request (L7: a mesh or client-side balancing) | 50% |

Connections opened before the scale-up stay where they are. The new pods sit idle while the old ones are overloaded. This hits **gRPC and HTTP/2** hardest, because they use one long-lived connection per client (Module 03, Topic 07), and database pools and keep-alive HTTP agents too.

Fixes, from simple to thorough:

- **Limit connection age** on the server: close keep-alive connections after a while, or send HTTP/2 `GOAWAY` (gRPC: `maxConnectionAge`). Clients reconnect and are balanced anew.
- **Client-side balancing:** a headless Service returns all pod IPs, and the client spreads requests (gRPC's `round_robin`).
- **A service mesh** (Linkerd, Istio) balances each request at L7, and adds retries, mTLS and metrics.

## DNS inside the cluster

CoreDNS gives each Service a name: `<service>.<namespace>.svc.cluster.local`. A pod's `/etc/resolv.conf` looks like this:

```
nameserver 10.96.0.10
search default.svc.cluster.local svc.cluster.local cluster.local
options ndots:5
```

So `api` and `payments.billing` work as short names. But **ndots:5** means: a name with fewer than five dots is first tried with every search suffix. From the script:

| Lookup from namespace `default` | Found as | DNS queries |
|---|---|---|
| `api` | api.default.svc.cluster.local | 2 |
| `payments.billing` | payments.billing.svc.cluster.local | 4 |
| `api.stripe.com` | api.stripe.com | **8** |
| `api.stripe.com.` (trailing dot) | api.stripe.com | 2 |

Each try is an A and an AAAA query. Node does not cache DNS. Each new connection resolves the name again. 1,000 outgoing calls per second without connection reuse become 8,000 DNS queries per second, and CoreDNS becomes the bottleneck, with timeouts that look like partner outages.

Fixes: reuse connections (a keep-alive agent), write external names with a trailing dot, or lower `ndots` for the pod:

```yaml
spec:
  dnsConfig:
    options: [{ name: ndots, value: "2" }]
```

## Ingress

A Service of type LoadBalancer gives one service one IP. For HTTP, an **ingress controller** (NGINX, Traefik, the cloud's) takes all traffic behind one load balancer and routes by host and path:

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata: { name: shop }
spec:
  tls: [{ hosts: [shop.example.com], secretName: shop-tls }]
  rules:
    - host: shop.example.com
      http:
        paths:
          - { path: /,           pathType: Prefix, backend: { service: { name: web,    port: { number: 80 } } } }
          - { path: /api,        pathType: Prefix, backend: { service: { name: api,    port: { number: 80 } } } }
          - { path: /api/health, pathType: Exact,  backend: { service: { name: health, port: { number: 80 } } } }
```

From the script:

| Request | Goes to |
|---|---|
| `/api/orders/7` | api |
| `/apiv2/orders` | **web**: `Prefix` matches whole path segments, not characters |
| `/api/health` | health (Exact wins) |
| `/api/health/deep` | api (Exact matches only exactly) |

The ingress controller terminates TLS (Module 08, Topic 10), and cert-manager renews certificates automatically. Your pods see the client's IP only in `X-Forwarded-For` (Module 01, Topic 06). The **Gateway API** is the newer, richer successor of Ingress, with the same ideas.

## NetworkPolicy

By default, every pod may talk to every other pod, in every namespace. A compromised pod can reach your database directly (Module 08, Topic 01).

A NetworkPolicy changes this, with one surprising rule: **once a policy selects a pod for a direction, everything not explicitly allowed in that direction is denied**. From the script:

| Policies | web→db | api→db | api→DNS |
|---|---|---|---|
| None | yes | yes | yes |
| db: ingress only from api | **no** | yes | yes |
| + api: egress only to db | no | yes | **no**: api cannot even look up "db" |
| + api: egress to db and DNS | no | yes | yes |

Forgetting DNS in an egress policy is the classic mistake: everything fails with timeouts on name lookups.

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: db-from-api }
spec:
  podSelector: { matchLabels: { app: db } }
  policyTypes: [Ingress]
  ingress:
    - from: [{ podSelector: { matchLabels: { app: api } } }]
      ports: [{ port: 5432 }]
```

NetworkPolicies only work if the CNI plugin enforces them (Calico, Cilium do. Some simple ones silently ignore them).

## In production

- **Call services by name**, never by pod IP.
- **Watch for uneven load** after scale-ups. Per-pod request rates on a dashboard show it at once.
- **Reuse outgoing connections** with a keep-alive agent, and watch CoreDNS latency and errors.
- **Default-deny per namespace**, then allow what is needed, including DNS.
- **Debug from inside**: `kubectl exec` into a pod and use `curl`, `nslookup`, `getent hosts`. `kubectl get endpoints` first.

## Common mistakes

- Expecting a Service to balance gRPC or keep-alive traffic per request.
- External hostnames without a trailing dot in high-traffic code, with ndots:5.
- `path: /api` and surprise that `/apiv2` does not match.
- An egress policy without DNS.
- NetworkPolicies on a CNI that does not enforce them, and believing you are protected.
- Logging the ingress controller's IP as the client IP.

## Advantages and disadvantages

**Advantages**

- Stable names for changing pods, with readiness built in.
- One entry point for all HTTP traffic, with TLS in one place.
- Fine-grained network isolation, declared next to the app.

**Disadvantages**

- L4 balancing surprises long-lived connections.
- DNS defaults are costly for external names.
- Many layers (CNI, kube-proxy, CoreDNS, ingress, mesh) to understand when a request does not arrive.

## When to use it, and when not

**Use it when**

- ClusterIP Services for all internal calls, Ingress or Gateway for HTTP from outside, NetworkPolicies in every shared cluster.

**Avoid it when**

- A service mesh for three services: start with connection age limits and client-side balancing, and add a mesh when retries, mTLS and per-request balancing are needed across many services.

## Interview questions

**Why do gRPC clients overload some pods after a scale-up?** A Service balances per connection, at L4. gRPC keeps one long-lived HTTP/2 connection per client, so all its requests go to the pod chosen when it connected. New pods get no traffic. Limit connection age, balance on the client side with a headless Service, or use a mesh.

**What does `ndots:5` do, and why does it matter?** Names with fewer than five dots are first tried with each search domain. An external name like `api.stripe.com` causes several failed lookups before the real one, multiplying DNS traffic. Use a trailing dot, lower ndots, or reuse connections.

## Exercises

1. A pod in namespace `shop` calls `orders`. Which name does DNS find, and how many queries?
2. Why does `/apiv2` not match an Ingress rule for `path: /api, pathType: Prefix`?

<details><summary>Answers</summary>

1. `orders.shop.svc.cluster.local`, at the first suffix: 2 queries (A and AAAA).
2. Prefix compares whole path segments. `apiv2` is a different segment from `api`.
</details>

## Summary

Every pod has an IP on a flat network, but pods change, so Services give them stable names and virtual IPs. kube-proxy balances per connection, so long-lived connections ignore new pods unless connection age is limited or balancing moves to L7. DNS with ndots:5 tries search domains first, multiplying queries for external names. Ingress routes HTTP by host and path segment, and terminates TLS. NetworkPolicies turn the default "allow all" into "deny what is not allowed", and egress policies must allow DNS.

## Quiz

1. When does kube-proxy choose a pod?
2. What is a headless Service for?
3. How many DNS queries does `api.stripe.com` cost with ndots:5 and three search domains?
4. What happens to traffic once a NetworkPolicy selects a pod for ingress?
5. Who terminates TLS for an Ingress?

<details><summary>Quiz answers</summary>

1. When a connection is opened.
2. DNS returns the pod IPs, for client-side balancing and StatefulSets.
3. Eight: four names, each with an A and an AAAA query.
4. Everything not explicitly allowed by some policy for that pod is denied.
5. The ingress controller, with a certificate from a Secret, often managed by cert-manager.

</details>

## Runnable code

- [code/networking.ts](code/networking.ts): Keep-alive clients that ignore new pods, DNS lookups with ndots:5, Ingress path matching, and NetworkPolicies that forget DNS

---

← [Resources and Autoscaling](../06-resources-and-autoscaling/) · [Continuous Integration](../08-continuous-integration/) →
