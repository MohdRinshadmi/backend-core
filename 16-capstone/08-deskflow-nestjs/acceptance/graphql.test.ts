/** Milestone M5: the web app reads everything for one screen with one request, and with few queries. Only this file uses GraphQL. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { expectProblem, expectStatus, metricSum, request, requireService, scrapeMetrics, uniq, type ApiResponse } from "../../tools/acceptance-kit.ts";
import { addAgent, inGroups, newComment, newTenant, newTicket, ok, type Person, type Tenant, type Ticket } from "./helpers.ts";

interface Result { data?: any; errors?: { message: string; path?: (string | number)[]; extensions?: { code?: string } }[] }
const post = (p: Person, query: string, variables?: object): Promise<ApiResponse<Result>> => p.post<Result>("/graphql", { query, ...(variables ? { variables } : {}) });
async function ask(p: Person, query: string, variables?: object): Promise<any> {
  const body = ok(await post(p, query, variables));
  assert.equal(body.errors, undefined, JSON.stringify(body.errors));
  return body.data;
}
function expectError(res: ApiResponse<Result>, status: number, code: string): void {
  expectStatus(res, status);
  assert.equal(res.body.errors?.[0]?.extensions?.code, code, res.text.slice(0, 300));
  assert.doesNotMatch(res.text, /stacktrace|node_modules|SELECT /, "the error shows internals");
}

let t: Tenant, agents: Person[], tickets: Ticket[];
before(async () => {
  await requireService();
  t = await newTenant();
  agents = await Promise.all(Array.from({ length: 4 }, (_, i) => addAgent(t, "agent", `Agent ${i}`)));
  tickets = await inGroups(Array.from({ length: 60 }), 10, (_, i) => newTicket(t.admin, { subject: `Ticket ${i}`, ...(i % 5 === 4 ? {} : { assignee_id: agents[i % 5]!.id }) }));
  await inGroups(tickets, 10, async (x, i) => { for (let k = 0; k < 3; k++) await newComment(agents[(i + k) % 4]!, x.id, `Answer ${k}`); });
});

const SCREEN = `query Screen($first: Int!) {
  tickets(first: $first) {
    nodes { id number subject status priority requester { name } assignee { id displayName } comments(first: 5) { nodes { bodyHtml author { id displayName } } pageInfo { hasNextPage } } }
    pageInfo { hasNextPage endCursor }
  }
}`;

describe("one screen, one request", () => {
  it("M5: shows the same as the REST API", async () => {
    const list = (await ask(t.admin, SCREEN, { first: 50 })).tickets;
    assert.equal(list.nodes.length, 50);
    assert.equal(list.pageInfo.hasNextPage, true);
    const rest = ok(await t.admin.get<{ data: Ticket[] }>("/tickets?limit=50")).data;
    assert.deepEqual(list.nodes.map((n: any) => [n.id, n.number, n.subject, n.assignee?.id ?? null]), rest.map((x) => [x.id, x.number, x.subject, x.assignee?.id ?? null]));
    for (const n of list.nodes) {
      const i = tickets.findIndex((x) => x.id === n.id);
      assert.deepEqual(n.comments.nodes.map((c: any) => [c.bodyHtml, c.author?.id ?? null]), [["<p>Where is it?</p>", null], ...[0, 1, 2].map((k) => [`Answer ${k}`, agents[(i + k) % 4]!.id])], "comments landed at the wrong ticket");
    }
  });

  it("M5: needs at most 4 SQL queries for 50 tickets with assignees, comments and authors", async () => {
    const read = async () => { const s = await scrapeMetrics(); return { operations: metricSum(s, "graphql_operations_total"), queries: metricSum(s, "graphql_sql_queries_total") }; };
    await ask(t.admin, SCREEN, { first: 50 });
    const start = await read();
    await ask(t.admin, SCREEN, { first: 50 });
    const end = await read();
    assert.equal(end.operations - start.operations, 1, "somebody else uses GraphQL right now, or BASE_URL points to a load balancer");
    const used = end.queries - start.queries;
    assert.ok(used >= 1 && used <= 4, `${used} queries. More than 50 means that every ticket asks for itself`);
  });

  it("M5: goes from page to page like every Relay client expects", async () => {
    const seen: string[] = [];
    let after: string | null = null;
    do {
      const c: any = (await ask(t.admin, "query($after: String) { tickets(first: 25, after: $after) { edges { cursor node { id } } pageInfo { hasNextPage endCursor } } }", { after })).tickets;
      seen.push(...c.edges.map((e: any) => e.node.id));
      assert.equal(c.pageInfo.endCursor, c.edges.at(-1).cursor);
      after = c.pageInfo.hasNextPage ? c.pageInfo.endCursor : null;
    } while (after && seen.length < 200);
    assert.deepEqual(seen, tickets.map((x) => x.id).sort((a, b) => seen.indexOf(a) - seen.indexOf(b)));
    assert.equal(seen.length, 60);

    const first = (await ask(t.admin, "query($id: ID!) { ticket(id: $id) { comments(first: 3) { nodes { id } pageInfo { hasNextPage endCursor } } } }", { id: tickets[0]!.id })).ticket.comments;
    const rest = (await ask(t.admin, "query($id: ID!, $after: String) { ticket(id: $id) { comments(first: 3, after: $after) { nodes { id } pageInfo { hasNextPage } } } }", { id: tickets[0]!.id, after: first.pageInfo.endCursor })).ticket.comments;
    assert.deepEqual([first.nodes.length, first.pageInfo.hasNextPage, rest.nodes.length, rest.pageInfo.hasNextPage], [3, true, 1, false]);
  });

  it("M5: filters, and follows people to their tickets", async () => {
    const who = agents[1]!;
    const mine = tickets.filter((_, i) => i % 5 === 1).map((x) => x.id).sort();
    const data = await ask(t.admin, `query($id: ID!) { tickets(first: 100, filter: { assigneeId: $id, status: open }) { nodes { id } } agents(first: 10) { nodes { id displayName role active tickets(first: 20) { nodes { id } } } } me { id } }`, { id: who.id });
    assert.deepEqual(data.tickets.nodes.map((n: any) => n.id).sort(), mine);
    assert.deepEqual(data.agents.nodes.find((a: any) => a.id === who.id).tickets.nodes.map((n: any) => n.id).sort(), mine);
    assert.equal(data.agents.nodes.length, 5);
    assert.equal(data.me.id, t.admin.id);
  });
});

describe("limits", () => {
  const nested = (n: number): string => (n ? `tickets(first: 1) { nodes { assignee { id ${nested(n - 1)} } } }` : "");

  it("M5: refuses queries that are too deep", async () => {
    await ask(t.admin, `{ ${nested(2)} }`); // depth 6
    expectError(await post(t.admin, `{ ${nested(3)} }`), 400, "query_too_deep"); // depth 9
    expectError(await post(t.admin, `{ ...Q } fragment Q on Query { ${nested(3)} }`), 400, "query_too_deep");
  });

  it("M5: refuses queries that are too expensive, however they are written", async () => {
    await ask(t.admin, "{ tickets(first: 100) { nodes { comments(first: 8) { nodes { id } } } } }"); // 900
    const expensive: [string, string, object?][] = [
      ["directly", "{ tickets(first: 100) { nodes { comments(first: 10) { nodes { id } } } } }"], // 1100
      ["with aliases", "{ a: tickets(first: 100) { nodes { comments(first: 5) { nodes { id } } } } b: tickets(first: 100) { nodes { comments(first: 5) { nodes { id } } } } }"],
      ["with variables", "query($n: Int) { tickets(first: $n) { nodes { comments(first: $n) { nodes { id } } } } }", { n: 50 }],
      ["with a fragment", "{ tickets(first: 50) { nodes { ...F } } } fragment F on Ticket { comments(first: 50) { edges { node { id } } } }"],
      ["with the default size", "{ tickets { nodes { comments(first: 100) { nodes { id } } } } }"],
    ];
    for (const [how, query, variables] of expensive) {
      const res = await post(t.admin, query, variables);
      assert.equal(res.status, 400, how);
      expectError(res, 400, "query_too_complex");
    }
  });

  it("M5: refuses wrong arguments and broken queries", async () => {
    for (const first of [0, -1, 101]) expectError(await post(t.admin, `{ agents(first: ${first}) { nodes { id } } }`), 200, "validation_failed");
    expectError(await post(t.admin, '{ tickets(after: "made-up") { nodes { id } } }'), 200, "invalid_cursor");
    expectError(await post(t.admin, "{ tickets {"), 400, "GRAPHQL_PARSE_FAILED");
    expectError(await post(t.admin, "{ tickets { nodes { password } } }"), 400, "GRAPHQL_VALIDATION_FAILED");
    const change = await post(t.admin, 'mutation { deleteTicket(id: "1") { id } }');
    assert.ok(change.body.errors?.length && !change.body.data, "GraphQL only reads here");
    const batch = await t.admin.post("/graphql", Array.from({ length: 10 }, () => ({ query: "{ me { id } }" })));
    assert.ok(batch.status >= 400 && batch.status < 500, "a list of operations goes around the limits");
  });
});

describe("GraphQL has the same walls", () => {
  it("M5: answers wrong credentials like every other path", async () => {
    const path = `/t/${t.slug}/graphql`;
    const other = await newTenant();
    for (const token of [undefined, "hello", await other.admin.token()]) {
      const res = await request("POST", path, { json: { query: "{ me { id } }" }, ...(token ? { token } : {}) });
      expectProblem(res, 401, "unauthenticated");
      assert.match(res.headers.get("www-authenticate") ?? "", /^Bearer\b/i);
    }
  });

  it("M5: knows nothing about another tenant", async () => {
    const other = await newTenant();
    const [mine, invented] = [await post(other.admin, "query($id: ID!) { ticket(id: $id) { id } }", { id: tickets[0]!.id }), await post(other.admin, "query($id: ID!) { ticket(id: $id) { id } }", { id: uniq("none") })];
    assert.deepEqual([ok(mine), ok(invented)], [{ data: { ticket: null } }, { data: { ticket: null } }]);
    const data = await ask(other.admin, `query($id: ID!) { tickets(filter: { assigneeId: $id }) { nodes { id } } agents { nodes { id } } }`, { id: agents[0]!.id });
    assert.deepEqual([data.tickets.nodes, data.agents.nodes.map((a: any) => a.id)], [[], [other.admin.id]]);
  });
});
