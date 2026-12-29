# Containers — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. A container by hand
On a Linux machine, start a shell in new namespaces with `unshare --fork --pid --mount-proc --uts --net bash`. Change the hostname, list the processes, try to reach the network. Which namespaces did you create, and which are still shared?

**Hint:** `lsns` lists namespaces, and `/proc/<pid>/ns/` shows which ones a process uses.

## 2. Unpack an image
Run `docker save node:22-slim -o node.tar` and unpack it without Docker. Find the manifest, the config and the layers. Rebuild the root filesystem by applying the layers in order, including whiteouts (`.wh.` files).

## 3. A cgroup limit
Start a container with `--memory 100m` and a Node script that keeps allocating. What happens, what is the exit code, and where do you see the reason?

**Hint:** 137 = 128 + 9 (SIGKILL). `docker inspect` shows `OOMKilled`.

## 4. Shared base images
Your company has 40 services with 12 different base images. Plan a common base: what goes in, who updates it, and how do services pick up a new version?
