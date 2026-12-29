# Topic 04 — Kubernetes Basics

> You do not tell Kubernetes what to do. You tell it what you want, and it keeps working until the world looks like that.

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

**A thermostat.**

You do not switch the heating on and off. You set 21 °C (**desired state**). The thermostat measures (**actual state**), compares, and switches the heating on or off by itself, again and again (**control loop**).

If somebody opens a window, nobody has to send the thermostat a message. It notices at the next measurement that it is cold (**level-triggered**). A thermostat that only reacted to "window opened" messages would stay off for ever if one message got lost.

Kubernetes is a building full of thermostats: one for the number of copies, one for the network, one for the disks, each watching its own number.

## The problem

You have 30 containers and 6 servers. Which container runs where? What happens when a server dies at 3 a.m.? How do you replace version 1.4 with 1.5 on all of them without downtime? How do the others find the new containers?

Compose answers this for one host (Topic 03). Kubernetes answers it for a cluster of many.

## Desired state

You write **what** you want, in YAML, and send it to the API server:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
spec:
  replicas: 3
  selector:
    matchLabels: { app: api }
  template:                            # the pod to create, three times
    metadata:
      labels: { app: api }
    spec:
      containers:
        - name: api
          image: ghcr.io/acme/api:3f9c2a1
          ports: [{ containerPort: 3000 }]
          resources:
            requests: { cpu: 500m, memory: 256Mi }
---
apiVersion: v1
kind: Service
metadata:
  name: api
spec:
  selector: { app: api }              # all ready pods with this label
  ports: [{ port: 80, targetPort: 3000 }]
```

```bash
kubectl apply -f api.yaml     # send the wish. Running it twice changes nothing
```

Nobody says "start three containers". Controllers notice that three are wanted and zero exist, and act.

## The parts of a cluster

| Part | Job |
|---|---|
| **API server** | The only door. Every component and every `kubectl` talks to it |
| **etcd** | The database behind it: the desired and the reported state |
| **Controllers** | Loops that compare desired and actual state and act on the difference |
| **Scheduler** | Picks a node for each new pod |
| **kubelet** | An agent on every node. Starts the pods assigned to it, reports their state |
| **kube-proxy** / CNI | Makes Services and pod networking work on each node (Topic 07) |

Nothing talks to anything directly. A controller writes "pod X should exist", the scheduler writes "pod X goes to node 2", the kubelet on node 2 reads that and starts it. Everyone watches the API server.

In a managed cluster (EKS, GKE, AKS), the cloud runs the API server, etcd, scheduler and controllers. You only see the nodes, or not even those (Autopilot, Fargate).

## The control loop

From the script, three replicas, and node-2 loses power at tick 3:

```
Serving per tick: 1:3  2:3  3:2  4:3  5:3  6:3
```

Nobody was called. The node controller waits a grace period without heartbeats, then deletes the pods on the dead node. The ReplicaSet controller counts two where three are wanted and creates one. The scheduler places it on a healthy node. The kubelet starts it.

**Level-triggered** is the key word. Controllers do not react to events such as "a pod died". They look at the state and act on the difference. Events get lost: a watch reconnects, a controller restarts. From the script, with 100 pod crashes and 8 lost events:

| Controller | Pods at the end (20 wanted) |
|---|---|
| Edge-triggered: "a pod died, so create one" | 12 |
| Level-triggered: "count, compare, fix" | **20** |

This is why Kubernetes heals: every loop starts from the truth.

## The main objects

| Object | What it is |
|---|---|
| **Pod** | One or more containers that share a network and volumes. The smallest unit. Never created directly |
| **Deployment** | "N copies of this pod, and a strategy to replace them". For stateless services |
| **ReplicaSet** | Keeps N pods of one version. Created by the Deployment, one per version |
| **Service** | A stable name and address in front of changing pods (Topic 07) |
| **Job**, **CronJob** | Run until done, once or on a schedule (Module 09, Topic 06) |
| **StatefulSet** | Pods with stable names and their own disks: databases, Kafka |
| **DaemonSet** | One pod on every node: log collectors, monitoring agents |
| **ConfigMap**, **Secret** | Configuration and secrets for pods (Topic 09) |
| **Namespace** | A folder for objects: per team or per environment |

A **pod** gets a new name and a new IP each time it is created. Never rely on either. Everything else finds pods through **labels**.

## Labels and selectors

Labels are key-value pairs on objects. Selectors pick objects by label. A Deployment finds its pods by label, a Service finds its endpoints by label.

From the script:

| Service selector | Endpoints |
|---|---|
| `app: api` | 3 (the not-yet-ready v2 pod is left out) |
| `app: api, version: v1` | 3 |
| `app: apl` (typo) | **0**: every request fails, and no error says why |

A Service only sends traffic to pods that match **and** are **ready** (Topic 05). `kubectl get endpoints api` is the first thing to check when a Service answers nothing.

## Scheduling

The scheduler places a pod on a node with enough **unreserved** capacity. It counts the pod's **requests**, not what the pod really uses. From the script, three nodes with 4 CPU each:

| Replicas × request | Scheduled | Pending |
|---|---|---|
| 10 × 1 CPU | 10 | 0 |
| 12 × 1 CPU | 12 | 0 |
| 14 × 1 CPU | 12 | **2** |
| 3 × 5 CPU | 0 | **3**: fits on no single node, though 12 CPU are free in total |

A pod that stays `Pending` shows the reason in `kubectl describe pod`: `0/3 nodes are available: 3 Insufficient cpu`. A cluster autoscaler then adds nodes. Requests that are much higher than real usage waste money (Topic 06).

## When something does not run

| Status | Usually means | Look at |
|---|---|---|
| `Pending` | No node has room, or a volume cannot be attached | `kubectl describe pod`: Events |
| `ImagePullBackOff` | Wrong image name or tag, or no permission for the registry | Events |
| `CrashLoopBackOff` | The container starts and exits again and again | `kubectl logs --previous` |
| `Running`, but no traffic | Not ready, or the Service selector does not match | `kubectl get endpoints` |
| `OOMKilled` | Memory limit reached | `kubectl describe pod`: Last State (Topic 06) |

`kubectl describe` and `kubectl get events` answer most questions.

## In production

- **Use a managed cluster.** Running etcd and the control plane yourself is a job of its own.
- **Everything in git, applied by a pipeline** (Topic 09). `kubectl edit` in production is the new "fix it by hand on the server".
- **Namespaces and RBAC:** teams get rights to their namespace, not to the cluster.
- **At least two replicas, on different nodes**, for everything that serves users. A `PodDisruptionBudget` keeps node maintenance from stopping all of them.
- **Requests on every pod.** Without them the scheduler is blind.

## Common mistakes

- Creating bare pods instead of Deployments. Nobody recreates them when they die.
- A Service selector that does not match the pod labels.
- Relying on pod names or IPs.
- No requests, so nodes get overfilled and pods are evicted under pressure.
- Adopting Kubernetes for two services and one developer.

## Advantages and disadvantages

**Advantages**

- Self-healing: dead pods and nodes are replaced without a person.
- Declarative: the wanted state lives in git, and the cluster keeps converging to it.
- One platform for services, jobs, cron and stateful systems, the same in every cloud.

**Disadvantages**

- Large and complex: networking, storage, RBAC and upgrades take real expertise.
- YAML in large amounts, and many ways to get it subtly wrong.
- Overkill and expensive for small systems.

## When to use it, and when not

**Use it when**

- Many services, several teams, and a need for rolling updates, autoscaling and self-healing.
- You want the same platform across clouds or on your own hardware.

**Avoid it when**

- A few services that fit a managed platform (Cloud Run, ECS Fargate, Fly.io, Render). They give most of the benefits with a fraction of the work.

## Interview questions

**What happens when a node dies?** The node controller notices missing heartbeats and, after a grace period, deletes its pods. The ReplicaSet controllers see fewer pods than wanted and create new ones, which the scheduler places on healthy nodes.

**What does "level-triggered" mean, and why does it matter?** A controller acts on the difference between desired and actual state, not on individual events. Lost events or a restarted controller do no harm, because the next loop starts from the real state.

## Exercises

1. A Deployment wants 4 replicas, and you delete one pod by hand. What happens?
2. Why does a pod with `requests.cpu: 6` stay `Pending` in a cluster of 4-CPU nodes?

<details><summary>Answers</summary>

1. The ReplicaSet counts 3, creates a new pod, and it is scheduled and started. After a few seconds there are 4 again.
2. A pod must fit on one node. No node has 6 CPU to reserve, whatever the total.
</details>

## Summary

Kubernetes stores a desired state and runs control loops that move the actual state towards it. The API server and etcd hold the state, controllers compare and act, the scheduler places pods by their requests, and the kubelet starts them. Controllers are level-triggered, so they heal even when events are lost. Deployments manage replaceable pods, Services find them by labels and readiness, and pods are never addressed by name or IP.

## Quiz

1. What is the only component that every other component talks to?
2. What does the scheduler count when it places a pod?
3. Why should you not create pods directly?
4. Which two conditions must a pod meet to receive traffic from a Service?
5. What does `CrashLoopBackOff` mean, and what is the first command to run?

<details><summary>Quiz answers</summary>

1. The API server.
2. The requests of the pod against the unreserved capacity of each node.
3. Nobody recreates them when they die. A Deployment does.
4. Its labels match the selector, and it is ready.
5. The container keeps exiting after start. `kubectl logs <pod> --previous`.

</details>

## Runnable code

- [code/control-loop.ts](code/control-loop.ts): A small cluster where a node dies and the loop repairs it, edge- against level-triggered controllers with lost events, a scheduler that packs by requests, and Service selectors with a typo

---

← [Docker Compose](../03-docker-compose/) · [Probes and Rolling Updates](../05-probes-and-rolling-updates/) →
