# Docker Images — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a layer, and when is it rebuilt?
2. What is a multi-stage build?
3. What is `.dockerignore` for?

## Intermediate

4. How do you order a Dockerfile for a Node app, and why?
5. Why pin base images by digest?
6. How do you use a private npm token during the build safely?

## Advanced

7. What happens to SIGTERM with `CMD npm start`?
8. Your image works on your Mac and fails in production with "exec format error". Why?
9. How do you keep build times low in CI?

---

## Answer sketches

<details><summary>Show</summary>

**1.** The result of one instruction. It is rebuilt when its parent, its instruction, or the files it copies change, and so is everything after it.

**2.** Several `FROM` stages in one file. You build in a full one and copy only the output into a small final image.

**3.** It keeps files out of the build context: a smaller, faster context, and no secrets, `.git` or local `node_modules` in the image.

**4.** Base, package files, install, code, build. Dependencies change rarely and the install is slow, so it stays cached while code changes.

**5.** Tags move. A digest always means the same content, so builds are reproducible and updates are deliberate.

**6.** A build secret mount: `RUN --mount=type=secret,id=npmrc,target=/root/.npmrc npm ci`. Never `COPY` or `ARG`.

**7.** The shell is PID 1 and does not pass it on. The app keeps running, and is killed with SIGKILL after the grace period, cutting open requests.

**8.** It was built for `arm64` on the Mac, and the server is `amd64`. Build for the target platform with buildx.

**9.** A good order, a small context, cache mounts, a shared cache in the registry, and building only what changed.

</details>
