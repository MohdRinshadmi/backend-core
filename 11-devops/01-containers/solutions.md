# Containers — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** The Debian and Node layers have the same content in all ten, so the same digest, and are stored once. Only each service's dependencies and code are different: 180 MB + 10 × 42 MB.

**2.** The deletion is only a whiteout in A's own writable layer. The image layers are read-only and shared, and B's writable layer has no whiteout.

**3.** The 150 MB cache is in the install layer. The `rm` layer only adds a whiteout on top. Every layer is shipped.

## B. Build

**4.** About 152 MB: a new Node layer (110 MB, different content, different digest), plus its own dependencies and code. The Debian layer is shared.

**5.** `img.layers.forEach((l, i) => console.log(i, l.digest, (l.size / MB).toFixed(1) + " MB"))`.

**6.** Walk the layers from bottom to top. Remember each path that holds a file. When a later layer has `null` for that path, report it with the layer number that still contains it.

**7.** In `read`, besides `changes.has(path)`, check whether any key ending in `/` is a prefix of `path` and is `null`. If so, return `undefined`.

## C. Reason

**8.** It matters more than before. All containers share that kernel: its features (cgroup v2, overlay), its bugs and its security holes. A container brings its own user space, not its own kernel.

**9.** Containers share one kernel, and a kernel hole lets code escape to the host and to your API. Use a separate cluster or nodes, a sandbox like gVisor or Firecracker microVMs, no root, seccomp and a read-only filesystem.

**10.** `docker history`: large layers from build tools, caches deleted in separate steps, a full base image instead of `slim`, devDependencies. A multi-stage build (Topic 02) usually brings it below 300 MB. And check whether a timestamp breaks layer sharing.
