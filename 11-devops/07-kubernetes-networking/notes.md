# Kubernetes Networking — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Pods change, names stay: Service (stable name + virtual IP) → ready pods by label. Balanced per connection.

## Layers
CNI (pod network) · kube-proxy / eBPF (Service IPs) · CoreDNS (names) · Ingress/Gateway (HTTP in) · NetworkPolicy (who may talk)

## DNS
`svc.ns.svc.cluster.local` · search domains + ndots:5 · external names: trailing dot, lower ndots, or reuse connections

## Ingress
host + path · Prefix = whole segments · Exact beats Prefix · longest Prefix wins · TLS at the controller

## What trips people up
- gRPC/HTTP/2 and keep-alive stick to one pod. New pods idle.
- Node does not cache DNS. Every new connection resolves again.
- One policy selecting a pod = default deny for that direction.
- Egress policies must allow DNS (port 53 to CoreDNS).
- Some CNIs ignore NetworkPolicies without an error.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
