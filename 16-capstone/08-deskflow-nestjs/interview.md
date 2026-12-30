# DeskFlow — Interview Guide

> Most companies that sell software have many customers on one system. "How do you keep them apart?" is one of the most useful questions that you can answer well.

## The project in two minutes

Say it in your own words, with your own numbers:

> "DeskFlow is a help desk for many companies on one system. All share the same tables, so the main topic is separation. The guard checks the token against the settings of the tenant in the path. Below that, PostgreSQL has row-level security, and the service uses a role that cannot get around it. I can delete the condition from a query, and nothing leaks. A test in CI finds every new table without a policy.
>
> Each company signs in with its own identity provider, and its directory creates and switches off accounts with SCIM. A deactivation counts from the next request, and open WebSockets close within seconds, although the token is still valid.
>
> The web app reads with GraphQL. A screen with 50 tickets needed … queries at first, and now it needs four.
>
> Every ticket has two clocks that count only office hours. The date is in PostgreSQL. A delayed job in BullMQ is only the alarm, and a sweep finds the alarms that got lost.
>
> When one tenant imports 10,000 tickets, a small one used to wait … seconds. Now it waits …, because tenants take turns, and the timers have a worker of their own."

## Decisions and trade-offs

| Decision | Instead of | What it costs |
|----------|------------|---------------|
| Shared tables | One database per tenant | A mistake could reach everybody, and a backup of one tenant is work. In return, a new tenant costs nothing, and there is one migration |
| Row-level security, too | Only conditions in the code | A transaction and one more statement for each unit of work. In return, a forgotten condition is harmless |
| Errors without a tenant setting | Empty results | A forgotten setting breaks a page. In return, it is found in the first test |
| Looking at the account in every request | Trusting the token | One query per request. In return, a deactivation counts at once |
| GraphQL only for reading | GraphQL for everything | Two styles in one API. In return, commands have status codes and idempotency keys |
| WebSockets | Server-sent events | Tickets, heartbeats, limits, all by hand. In return, a client changes its subscriptions, and the server knows who is looking |
| No repetition of missed messages | A stream with positions | The client loads the state again. In return, nothing has to be stored |
| An alarm for each clock, and a sweep | Only a sweep every second | Two ways to the same goal. In return, exact times, and nothing is lost |
| Own turns | A paid product, or one queue per tenant | A dispatcher that I have to operate. In return, 500 tenants do not mean 500 queues |

## Ten questions

Answer aloud before you open the answers.

**Basic**

1. What is a tenant, and which ways are there to keep tenants apart?
2. What is the N+1 problem, and what does DataLoader do about it?
3. Why does a foreign ticket give `404` and not `403`?

**Intermediate**

4. How does row-level security work, and who can get around it?
5. What happens if you use `SET` instead of `SET LOCAL` with a pool of connections?
6. Somebody is fired. Their token is valid for five more minutes. What happens?
7. How do you protect a GraphQL API from expensive queries?

**Advanced**

8. How do you make sure that an SLA alarm is neither lost nor sent twice?
9. One customer creates 90% of the load. What do you do?
10. The largest customer wants its data in another country, and apart from all others. How would you change the design?

<details>
<summary><strong>Answers</strong></summary>

**1.** A tenant is a customer company whose users share the system with others, but not the data. There are three usual ways: one database for each, one schema for each, or shared tables with a column for the tenant. The first one separates best and costs most, in money and in migrations. The last one is cheapest, and a mistake is worst there. I took shared tables and added row-level security.

**2.** One query loads 50 tickets. Then each ticket loads its assignee, and this makes 50 more. DataLoader collects all IDs that are asked for in the same moment, and calls my function once with the whole list. It also remembers them for this request. It must not live longer than the request, or it becomes a cache that knows no rights.

**3.** `403` says "it exists, but you may not see it". Then somebody could try IDs and learn which ones exist. For the same reason, an unknown tenant answers like a wrong token.

**4.** Each table has a policy, a condition that PostgreSQL adds to every query. Mine compares `tenant_id` with a setting of the transaction. Superusers, roles with `BYPASSRLS` and the owner of the table are not affected, unless the owner is forced. So the service has a role of its own. Views with the rights of their owner are another hole. And unique constraints and foreign keys look at all rows, so the tenant is part of every key.

**5.** `SET` changes the connection, and not the transaction. The connection goes back into the pool with the tenant of the last request. If the next request forgets to set its own tenant, it sees the data of the previous one. The mistake shows up only under load. `SET LOCAL` ends with the transaction, also after an error.

**6.** The directory sends a SCIM request that switches the account off. The API looks at the account with each request, so the next one gets `403`. Their open tickets go back to the team in the same transaction. A message through Redis tells all instances to close the WebSockets of this person. The token itself stays valid, but it opens nothing any more.

**7.** One request can ask for a million objects. I calculate the largest possible number of objects before I run anything, with variables, aliases and fragments, and refuse more than 1,000. The depth is limited to 8. A list of operations in one request is not allowed. On top of this, each tenant has a limit for requests, and the database has a timeout.

**8.** The due date is in PostgreSQL, saved with the change of the ticket. The delayed job is only a reminder. When it runs, one `UPDATE` with all conditions decides: is it late, still running, and not yet noticed? Only if this changes a row, a message goes out. So a second alarm does nothing. If the alarm is lost, a sweep finds the date some seconds later. What remains is a crash after the `UPDATE` and before the message. The ticket is right then, but the live message is missing. If this were an email, I would use an outbox.

**9.** First, protect the others: a limit per tenant for requests, for waiting work and for connections to the database. Work in the background takes turns, and urgent things have a worker of their own. Then I talk to the customer, because this may be normal use, and they may need another plan. If the load stays, I give them their own workers or their own database. A higher limit is a decision about money, and not only about technology.

**10.** The tenant is resolved in one place, so this place can also say *where* the tenant lives. I would build cells: a complete copy of the system with its own database, Redis and workers. A small global directory knows which tenant lives in which cell. Large customers get a cell of their own, and small ones share. This also limits the blast radius of a bad deployment, because I roll out cell by cell. The hard parts are moving a tenant from one cell to another without a pause, and everything that looks at all tenants, for example invoices and statistics.

</details>

## Be ready to show

- A query without a condition, and the empty hands of the attacker
- The audit in CI, and a pull request that it stopped
- The log of one GraphQL request, before and after DataLoader
- The two graphs of the small tenant during the big import

---

← [Rubric](rubric.md) · [Project brief](README.md) →
