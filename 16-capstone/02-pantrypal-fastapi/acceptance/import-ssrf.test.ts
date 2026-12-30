/**
 * Milestone M7: fetching an address that a stranger typed.
 *
 * The test's own web server has a private address, so your service must know exactly one exception:
 * IMPORT_PRIVATE_ALLOWLIST=<RECEIVER_HOST>:<IMPORT_MOCK_PORT>, by default 127.0.0.1:18099. Everything else stays forbidden.
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { api, env, expectInvalid, expectProblem, expectStatus, requireService, startMockServer, type MockReply, type MockServer } from "../../tools/acceptance-kit.ts";
import { expectFields, newCook, RECIPE_FIELDS, type Recipe, type Session } from "./helpers.ts";

let site: MockServer; // the one allowed address
let internal: MockServer; // stands for a database or an admin page
let cook: Session;
const pages = new Map<string, (visit: number) => MockReply>();
const visits = (path: string) => site.requests.filter((r) => r.path === path).length;

before(async () => {
  await requireService();
  cook = await newCook();
  internal = await startMockServer(() => html(recipePage({ name: "Internal secret" })));
  site = await startMockServer((req) => pages.get(req.path)?.(visits(req.path)) ?? { status: 404 }, Number(env("IMPORT_MOCK_PORT", "18099")));
});
after(async () => { await site?.close(); await internal?.close(); });

const html = (body: string): MockReply => ({ headers: { "content-type": "text/html; charset=utf-8" }, body });
const script = (data: unknown) => `<!doctype html><title>x</title><script type="application/ld+json">${JSON.stringify(data)}</script>`;
const jsonLd = (fields: object = {}) => ({
  "@context": "https://schema.org", "@type": "Recipe", name: "Bean soup", recipeYield: "4 servings", totalTime: "PT1H15M",
  recipeIngredient: ["200 g beans", "1 onion"], recipeInstructions: [{ "@type": "HowToStep", text: "Soak the beans." }, { "@type": "HowToStep", text: "Cook them." }], ...fields,
});
const recipePage = (fields: object = {}) => script(jsonLd(fields));
const importUrl = (url: string) => api.post<Recipe>("/recipes/import", { token: cook.token, json: { url }, timeoutMs: 20_000 });

let n = 0;
/** Publishes a page on the allowed server and returns its URL and path. */
function publish(reply: (visit: number) => MockReply): { url: string; path: string } {
  const path = `/page-${++n}`;
  pages.set(path, reply);
  return { url: site.url + path, path };
}

describe("import", () => {
  it("turns a web page into a private recipe", async () => {
    const { url } = publish(() => html(recipePage()));
    const res = await importUrl(url);
    expectStatus(res, 201);
    expectFields(res.body, RECIPE_FIELDS);
    assert.ok(res.headers.get("location")?.endsWith(`/recipes/${res.body.id}`));
    const { title, servings, total_minutes, visibility, source_url, ingredients, steps } = res.body;
    assert.deepEqual({ title, servings, total_minutes, visibility, source_url }, { title: "Bean soup", servings: 4, total_minutes: 75, visibility: "private", source_url: url });
    assert.deepEqual(ingredients, [{ name: "200 g beans", quantity: null, unit: null }, { name: "1 onion", quantity: null, unit: null }]);
    assert.deepEqual(steps, ["Soak the beans.", "Cook them."]);
  });

  it("copes with the shapes that real pages use", async () => {
    const graph = publish(() => html(script({ "@context": "https://schema.org", "@graph": [{ "@type": "WebPage" }, jsonLd({ "@type": ["Recipe", "NewsArticle"] })] })));
    const list = publish(() => html(script([jsonLd({ recipeInstructions: "Cook everything.", recipeYield: undefined, totalTime: undefined })])));
    expectStatus(await importUrl(graph.url), 201);
    const res = await importUrl(list.url);
    expectStatus(res, 201);
    assert.deepEqual([res.body.steps, res.body.servings, res.body.total_minutes], [["Cook everything."], 1, null]);
  });

  it("stores plain text, not HTML", async () => {
    const res = await importUrl(publish(() => html(recipePage({ name: "Fish &amp; <b>Chips</b>" }))).url);
    expectStatus(res, 201);
    assert.equal(res.body.title, "Fish & Chips");
  });

  it("says so when there is no recipe", async () => {
    const broken = '<script type="application/ld+json">{"@type": "Recipe", </script>';
    for (const body of ["<h1>Hello</h1>", broken, recipePage({ name: "", recipeIngredient: [] })]) expectProblem(await importUrl(publish(() => html(body)).url), 422, "no_recipe_found");
  });

  it("needs a signed-in user and a URL", async () => {
    expectProblem(await api.post("/recipes/import", { json: { url: "https://example.com/" } }), 401, "unauthenticated");
    expectInvalid(await api.post("/recipes/import", { token: cook.token, json: {} }), "url");
  });
});

describe("forbidden addresses", () => {
  it("are refused in every spelling, with the same answer", async () => {
    const answers = new Set<string>();
    for (const url of [
      "http://127.0.0.1/", "http://localhost/", "http://[::1]/", "http://0.0.0.0/",
      "http://[::ffff:127.0.0.1]/", "http://169.254.169.254/latest/meta-data/", "http://10.0.0.1/", "http://172.16.0.1/", "http://192.168.1.1/", "http://100.64.0.1/", "http://[fd00::1]/",
      "http://example.com:6379/", "http://user:password@example.com/", "ftp://example.com/", "file:///etc/passwd", "gopher://example.com/",
    ]) {
      const res = await importUrl(url);
      const p = expectProblem(res, 422, "url_not_allowed");
      assert.ok(res.ms < 4000, `${url} took ${res.ms.toFixed(0)} ms. Did the service try to connect?`);
      answers.add(`${p.title} ${p.detail ?? ""}`);
    }
    assert.equal(answers.size, 1, `different answers help an attacker to scan your network: ${[...answers].join(" | ")}`);
  });

  it("are refused as numbers, too", async () => {
    // Linux reads these as 127.0.0.1. Other systems do not know such a host, and then "no connection" is a correct answer as well.
    for (const url of ["http://2130706433/", "http://0x7f000001/", "http://127.1/"]) {
      const res = await importUrl(url);
      if (res.status === 502) expectProblem(res, 502, "source_unavailable");
      else expectProblem(res, 422, "url_not_allowed");
    }
  });

  it("stay forbidden next to the allowed one", async () => {
    expectProblem(await importUrl(`${internal.url}/admin`), 422, "url_not_allowed");
    assert.equal(internal.requests.length, 0, "the service connected to an internal address");
  });

  it("are not reached through a redirect", async () => {
    for (const target of [`${internal.url}/admin`, "http://127.0.0.1/", "http://169.254.169.254/latest/meta-data/", "file:///etc/passwd"]) {
      const { url } = publish(() => ({ status: 302, headers: { location: target } }));
      expectProblem(await importUrl(url), 422, "url_not_allowed");
    }
    assert.equal(internal.requests.length, 0, "the service followed a redirect to an internal address");
  });
});

describe("slow and broken sites", () => {
  it("may redirect up to three times", async () => {
    const end = publish(() => html(recipePage()));
    const chain = (hops: number): string => { let to = end.path; for (let i = 0; i < hops; i++) { const next = to; to = publish(() => ({ status: 301, headers: { location: next } })).path; } return site.url + to; };
    expectStatus(await importUrl(chain(3)), 201);
    expectProblem(await importUrl(chain(4)), 502, "source_unavailable");
  });

  it("are given up after 5 seconds, without a second attempt", async () => {
    const { url, path } = publish(() => ({ ...html(recipePage()), delayMs: 15_000 }));
    const res = await importUrl(url);
    expectProblem(res, 504, "source_timeout");
    assert.ok(res.ms < 8000, `took ${(res.ms / 1000).toFixed(1)} s`);
    assert.equal(visits(path), 1);
  });

  it("are refused above 5 MB", async () => {
    const { url } = publish(() => html(recipePage() + " ".repeat(6_000_000)));
    expectProblem(await importUrl(url), 422, "source_too_large");
  });

  it("get one more chance after 503, but not after 404", async () => {
    const shaky = publish((visit) => (visit === 1 ? { status: 503 } : html(recipePage())));
    expectStatus(await importUrl(shaky.url), 201);
    assert.equal(visits(shaky.path), 2);
    const down = publish(() => ({ status: 503 }));
    expectProblem(await importUrl(down.url), 502, "source_unavailable");
    assert.equal(visits(down.path), 2);
    const gone = publish(() => ({ status: 404 }));
    expectProblem(await importUrl(gone.url), 502, "source_unavailable");
    assert.equal(visits(gone.path), 1);
  });
});
