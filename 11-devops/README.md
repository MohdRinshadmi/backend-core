# Module 11 — DevOps

How code gets from a commit to running reliably on many machines: packaged as containers, run by Kubernetes, tested and delivered by pipelines, on infrastructure that is written down as code. In each step, the default works on a laptop and fails at scale: the image is 1.4 GB, the deploy drops requests, the autoscaler flaps, and the database is deleted by a rename.

**Before you start:** Module 07, Topics 05, 06 and 09 (scaling, load balancing, timeouts and retries), Module 08, Topic 11 (secrets), Module 04, Topic 09 (migrations), and Module 09, Topic 09 (operating workers). They are assumed here.

**By the end you can:** build small, fast, safe images, run a whole stack locally with Compose, explain what Kubernetes does when a node dies, deploy without dropping a request, size pods so they are neither throttled nor killed, find why traffic does not reach a pod, keep CI under ten minutes and trustworthy, release with canaries and roll back with compatible data, and change cloud infrastructure through reviewed plans.

Topics 01 to 03 are about containers, 04 to 07 about Kubernetes, and 08 to 10 about pipelines and infrastructure. Do the first three first. The other two groups can be read in either order.

The scripts need neither Docker nor Kubernetes nor Terraform. They rebuild the essential rules in small: layers addressed by content, Docker's cache, control loops, CFS quotas, DNS search paths and Terraform plans. Real HTTP servers and real SQLite files are used where it matters.

Every topic folder has the same files: the lesson (`README.md`), `notes.md`, `cheatsheet.md`, `exercises.md`, `solutions.md`, `problems.md`, `interview.md`, `resources.md` and `code/`.

## Topics (in order)

| # | Topic | Runnable code |
|---|-------|---------------|
| 01 | [Containers](01-containers/) | yes |
| 02 | [Docker Images](02-docker-images/) | yes |
| 03 | [Docker Compose](03-docker-compose/) | yes |
| 04 | [Kubernetes Basics](04-kubernetes-basics/) | yes |
| 05 | [Probes and Rolling Updates](05-probes-and-rolling-updates/) | yes |
| 06 | [Resources and Autoscaling](06-resources-and-autoscaling/) | yes |
| 07 | [Kubernetes Networking](07-kubernetes-networking/) | yes |
| 08 | [Continuous Integration](08-continuous-integration/) | yes |
| 09 | [Continuous Delivery](09-continuous-delivery/) | yes |
| 10 | [Infrastructure as Code](10-infrastructure-as-code/) | yes |

← [Course index](../README.md)
