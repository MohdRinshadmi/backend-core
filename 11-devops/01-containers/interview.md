# Containers — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a container?
2. How does a container differ from a virtual machine?
3. What is an image?

## Intermediate

4. What happens to files a container writes, when it is removed?
5. Why are images built from layers?
6. Why does deleting a file in a later `RUN` not make the image smaller?

## Advanced

7. How safe is it to run code from strangers in containers?
8. What does Kubernetes need from Docker to run your image?
9. Why does Docker on a Mac behave differently from Docker on Linux?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A normal process with its own view of the system (namespaces), resource limits (cgroups) and its own root filesystem from an image.

**2.** It shares the host's kernel, while a VM runs its own on emulated hardware. So it is lighter and faster, but isolates less strongly.

**3.** Read-only layers of file changes, each named by the hash of its content, plus configuration such as command, environment and user.

**4.** They are in the container's writable layer and are deleted with it. Data that must survive goes into a volume or an external store.

**5.** Equal layers are stored, cached and downloaded only once. A rebuild only redoes the layers that changed.

**6.** All layers are shipped. A deletion is only a whiteout on top. The file is still in the lower layer, readable with `docker save`.

**7.** Not safe enough on its own: one kernel for all. Add a sandbox (gVisor, Firecracker), separate nodes, no root, seccomp, read-only filesystems, or use VMs.

**8.** Nothing. Only an OCI image in a registry. Kubernetes uses containerd or CRI-O, which pull and run it with runc.

**9.** Docker Desktop runs containers in a hidden Linux VM. File access through bind mounts crosses the VM boundary and is slower, and networking differs (`host.docker.internal`).

</details>
