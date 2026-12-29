# Topic 01 — Containers

> A container is not a small computer. It is an ordinary process that has been told a few lies about the world around it.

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

**Shipping containers.**

Before 1956, every port loaded sacks, barrels and crates by hand, and each ship was packed differently. Then came a steel box of fixed size. The crane does not care whether it holds bananas or TVs. It only knows the box (**image**).

A container on a ship is not a ship of its own. Many share one ship, one engine and one crew (**the kernel**). Each has its own walls, so that the bananas do not see the TVs (**namespaces**), and a weight limit (**cgroups**).

And the contents are packed in layers: the pallet, then the boxes, then the label. If a hundred containers carry the same pallets, the port only keeps one set of pallets in stock (**shared layers**).

## The problem

"It works on my machine." Your laptop has Node 22.12, the server Node 20. Your laptop has `libvips` 8.15, the server 8.12. You installed `python3` two years ago and forgot about it, and `node-gyp` needs it.

Before containers, a server was set up by hand or by script, and then changed by hand for years. Two servers that should be equal were not. The application and everything it needs were not delivered together.

A container image delivers the application **with** its runtime, libraries and files, as one unit with one name. What you tested is what runs.

## What a container really is

On Linux, a container is a process, started with three extras:

| Extra | What it does | What the process believes |
|---|---|---|
| **Namespaces** | Give the process its own view | "I am PID 1, I am alone on the network, `/` is my root, my hostname is `api-7f9c`" |
| **cgroups** | Limit and count resources | "I may use 512 MB and one CPU" (it often does not know this, see Topic 06) |
| **A root filesystem** from an image | Replace the files it sees | "I run on Debian 12 with Node 22", although the host runs Ubuntu |

There is no second operating system. All containers on a host share **one kernel**. That is why a container starts in milliseconds, and why a hundred of them fit where ten virtual machines would.

```bash
docker run --rm -it node:22-slim sh
# inside:  ps aux     → only a few processes, sh is PID 1
# outside: ps aux     → the same sh, with a normal PID like 48213
```

## Containers and virtual machines

| | Container | Virtual machine |
|---|---|---|
| Kernel | Shared with the host | Its own |
| Start | Milliseconds | Seconds to minutes |
| Size | Megabytes | Gigabytes |
| Isolation | Good, but one kernel bug affects all | Strong: a hardware boundary |
| Runs another OS | No (a Linux container needs a Linux kernel) | Yes |

On a Mac or Windows, Docker Desktop secretly starts a small Linux VM, and the containers run in it. That is why file access across the boundary (bind mounts) is slower there.

In the cloud, both are combined: your containers run in VMs. Services like AWS Fargate or gVisor add a small VM or a kernel in user space per container, when strangers' code runs next to each other.

## An image is a stack of layers

An image is a list of **layers** plus some configuration (command, environment, user). Each layer is a set of file changes: added, changed or deleted files. Each is named by the **hash of its content**, its digest.

The container sees the union of all layers, looked at from the top down. Docker uses the **overlay** filesystem for this.

From the script, with ten services on the same Debian and Node base:

| | Space on disk |
|---|---|
| Each image with its own copy | 2,220 MB |
| Shared layers, stored once by digest | **600 MB** |

Pulling the first image downloads 222 MB. Each further one only 42 MB, its own dependencies and code. This is why a common base image for all services of a company pays off.

## Copy-on-write

Image layers are read-only. A running container gets one more, thin, **writable** layer on top.

- Writing a file copies it up into that layer first.
- Deleting a file writes a **whiteout**, a marker "this is deleted here".
- Two containers of the same image share all image layers and only have different top layers.

In the script, container A deletes `/etc/motd`. Container B still sees it, and the image's digests have not changed.

**When the container is removed, its writable layer is gone.** Uploads, a SQLite file or logs written there are lost. Anything that must survive belongs in a **volume** (Topic 03) or, better, in a database or object storage (Module 10, Topic 02).

## Deleting does not make an image smaller

Every layer is shipped, including the files that a later layer deletes. From the script:

| Dockerfile | Image size |
|---|---|
| `RUN apt-get install …` then `RUN rm -rf /var/cache/apt` | 320 MB |
| `RUN apt-get install … && rm -rf /var/cache/apt` | **170 MB** |

The same applies to secrets. `COPY .npmrc`, `RUN npm ci`, `RUN rm .npmrc`: the file is invisible in the container, but anybody who can pull the image can run `docker save` and unpack layer 2. In the script, that shows the npm token in plain text.

Secrets never go into a layer. Topic 02 shows build secrets (`RUN --mount=type=secret`).

## Same content, same digest

Because the name is the hash of the content, building twice from the same files gives the same layer, and caches and registries recognize it. A timestamp written into a file during the build changes the digest every time: no cache, no sharing, a fresh download on every server.

## The parts of the ecosystem

| Name | Role |
|---|---|
| **OCI** | The standard for image format, runtime and registries. Docker images are OCI images |
| **Docker** | Build tool, CLI and engine. One of several |
| **containerd**, **CRI-O** | Long-running daemons that pull images and manage containers. Kubernetes talks to them |
| **runc** | The small program that actually creates namespaces and cgroups and starts the process |
| **Registry** | Stores images: Docker Hub, GHCR, ECR, Artifact Registry |
| **Podman**, **Buildah**, **BuildKit** | Alternatives to build and run without a central daemon |

An image built with Docker runs on Kubernetes without Docker. Only the OCI format matters.

## In production

- **One process per container.** Logs, restarts and scaling become simple. A worker and an API are two containers of the same image with different commands.
- **Treat containers as cattle.** Never fix one by hand with `docker exec`. The next deploy replaces it. Change the image instead.
- **Write logs to stdout and stderr.** The platform collects them (Module 12, Topic 03).
- **Do not run as root** inside the container (Topic 02). If the process breaks out, it is root on the host.
- **Keep the host's kernel updated.** It is shared by all containers.

## Common mistakes

- Keeping data in the container's own filesystem and losing it on the next deploy.
- Believing a container is as isolated as a VM, and running untrusted code in it without further protection.
- Deleting caches or secrets in a separate `RUN` step and believing the image is clean.
- Building a different image for each environment instead of one image with different configuration.
- `docker exec` into production to "quickly fix" something, which disappears with the next restart.

## Advantages and disadvantages

**Advantages**

- The same artifact runs on a laptop, in CI and in production.
- Starts in milliseconds and needs little memory, so many fit on one machine.
- Shared layers make storing and pulling cheap.

**Disadvantages**

- Weaker isolation than a VM: one shared kernel.
- One more layer to understand when debugging (networks, filesystems, limits).
- Images can carry old libraries with known holes, which nobody notices without scanning.

## When to use it, and when not

**Use it when**

- Practically every server application today: APIs, workers, cron jobs.
- Several services or several versions have to run on the same machines.

**Avoid it when**

- A platform already does it for you (a static site on a CDN, a function on Lambda with a zip).
- You need a different kernel, a GUI, or strong isolation for strangers' code without extra tooling.

## Interview questions

**What is the difference between a container and a virtual machine?** A container is an isolated process that shares the host's kernel, isolated by namespaces and limited by cgroups. A VM emulates hardware and runs its own kernel. Containers are lighter and faster, VMs isolate more strongly.

**Why does `RUN rm` not make an image smaller?** Each instruction creates a layer, and all layers are shipped. A deletion only adds a whiteout on top. To save space, create and delete in the same `RUN`, or use a multi-stage build.

## Exercises

1. Two images share their first three layers. How much does pulling the second one download?
2. A container writes uploads to `/app/uploads`. What happens at the next deploy?

<details><summary>Answers</summary>

1. Only the layers it does not share: its own dependencies and code.
2. The container is replaced, its writable layer deleted, and the uploads are gone.
</details>

## Summary

A container is an ordinary process with its own view (namespaces), limits (cgroups) and root filesystem (an image). All containers share the host's kernel, so they start fast but isolate less than VMs. An image is a stack of read-only layers named by the hash of their content, so equal layers are stored and pulled once. A container adds a thin writable layer that disappears with it. Deleting in a later layer hides a file but ships it anyway, which matters for size and for secrets.

## Quiz

1. Which two kernel features turn a process into a container?
2. What does a container on a Linux host share with other containers?
3. What is a whiteout?
4. Why are layers named by a hash?
5. Where must data go that should survive a deploy?

<details><summary>Quiz answers</summary>

1. Namespaces (what it sees) and cgroups (what it may use).
2. The kernel.
3. A marker in an upper layer saying that a file of a lower layer is deleted.
4. So that equal content gets the same name and is stored, cached and downloaded only once.
5. Into a volume, or better into a database or object storage.

</details>

## Runnable code

- [code/layers.ts](code/layers.ts): Layers addressed by content and shared across ten images, copy-on-write for two containers, a deleted cache and a deleted secret that are still in the image, and a timestamp that breaks the cache

---

← [Module index](../) · [Docker Images](../02-docker-images/) →
