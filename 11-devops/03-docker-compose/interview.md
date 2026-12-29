# Docker Compose — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is Docker Compose for?
2. How do two services in one compose file reach each other?
3. What is a named volume?

## Intermediate

4. What is the difference between `depends_on` and `condition: service_healthy`?
5. How do you run database migrations before the API starts?
6. What is the difference between the `.env` file and `env_file:`?

## Advanced

7. Why should an application retry connections even with healthchecks?
8. What is the risk of `ports: ["5432:5432"]` on a server?
9. Why is Compose usually not enough for production?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Describing and running a multi-container application on one host, mostly for development and CI.

**2.** By service name on the project network, using the container port: `db:5432`.

**3.** Storage managed by Docker that lives independently of containers, and survives `down` but not `down -v`.

**4.** `depends_on` waits for the container to start, the condition waits for its healthcheck to pass.

**5.** A `migrate` service that runs once, and `depends_on: { migrate: { condition: service_completed_successfully } }` in the API.

**6.** `.env` fills variables in the compose file. `env_file:` loads variables into a container.

**7.** Startup order only exists in Compose. In production, dependencies restart, fail over or are slow, while the app keeps running.

**8.** The port is open on all interfaces, and Docker inserts firewall rules that bypass `ufw`. The database is reachable from the internet.

**9.** One host, no failover, no rolling updates across machines, no autoscaling or scheduling.

</details>
