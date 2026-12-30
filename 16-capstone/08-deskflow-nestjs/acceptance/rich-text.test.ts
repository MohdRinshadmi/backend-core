/** Milestone M2: customers write HTML, and agents read it with all their rights. Nothing in it may ever run. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { expectInvalid, expectStatus, requireService } from "../../tools/acceptance-kit.ts";
import { newComment, newTenant, newTicket, ok, type Comment, type Tenant } from "./helpers.ts";

let t: Tenant;
before(async () => { await requireService(); t = await newTenant(); });

const TAGS = new Set(["p", "br", "b", "strong", "i", "em", "u", "ul", "ol", "li", "blockquote", "code", "pre", "a"]);
/** Reads tags and attributes of cleaned HTML. Everything that is not on the list is a finding. */
function findings(html: string): string[] {
  const bad: string[] = [];
  for (const [, slash, name = "", rest = ""] of html.matchAll(/<(\/?)([^\s>/]*)([^>]*)>/g)) {
    if (!TAGS.has(name.toLowerCase())) bad.push(`<${name}>`);
    if (slash) continue;
    for (const [, attr = "", value = ""] of rest.matchAll(/([^\s=/"]+)\s*=\s*"([^"]*)"/g)) {
      if (name.toLowerCase() !== "a" || !["href", "rel", "target"].includes(attr.toLowerCase())) bad.push(`${name} ${attr}`);
      if (attr.toLowerCase() === "href" && !/^(https|mailto):/.test(value)) bad.push(`href ${value}`);
    }
    if (/\son\w+/i.test(rest.replace(/"[^"]*"/g, ""))) bad.push(`handler in ${name}`);
  }
  return bad;
}

const ATTACKS = [
  "<script>alert(1)</script>", "<img src=x onerror=alert(1)>", "<svg onload=alert(1)>", "<svg><script>alert(1)</script></svg>", '<a href="javascript:alert(1)">x</a>', '<a href="java\tscript:alert(1)">x</a>',
  '<a href="&#106;avascript:alert(1)">x</a>', '<a href="data:text/html,<script>alert(1)</script>">x</a>', '<a href="//evil.example">x</a>', '<a href="https://ok.example" onclick="alert(1)">x</a>', '<p style="position:fixed;inset:0">x</p>',
  '<iframe src="https://evil.example"></iframe>', '<form action="https://evil.example"><input name="password"></form>', '<math><mtext><table><mglyph><style><!--</style><img title="--&gt;&lt;img src=1 onerror=alert(1)&gt;">', '<p id="x" class="y">x</p>', "<b <script>alert(1)</script>>x</b>",
];

describe("messages in HTML", () => {
  it("M2: keep what is allowed", async () => {
    const ticket = await newTicket(t.admin, { body_html: "<p>Hello <strong>you</strong></p><ul><li>one</li></ul><blockquote>1 &lt; 2</blockquote>" });
    const [first] = await t.admin.all<Comment>(`/tickets/${ticket.id}/comments`);
    assert.equal(first!.author, null, "the first comment belongs to the requester");
    assert.equal(first!.body_html.replace(/\s+/g, " "), "<p>Hello <strong>you</strong></p><ul><li>one</li></ul><blockquote>1 &lt; 2</blockquote>");
    const link = (await newComment(t.admin, ticket.id, '<a href="https://ok.example/?a=1&amp;b=2">ok</a>')).body_html;
    assert.match(link, /href="https:\/\/ok\.example\/\?a=1&amp;b=2"/);
    for (const word of ["noopener", "noreferrer", "nofollow"]) assert.match(link, new RegExp(`rel="[^"]*\\b${word}\\b`));
  });

  it("M2: lose everything dangerous", async () => {
    const ticket = await newTicket(t.admin);
    for (const attack of ATTACKS) {
      const c = await newComment(t.admin, ticket.id, `before ${attack} after`);
      assert.deepEqual(findings(c.body_html), [], `${attack}\nbecame ${c.body_html}`);
      assert.match(c.body_html, /before/);
    }
    const stored = await t.admin.all<Comment>(`/tickets/${ticket.id}/comments`);
    for (const c of stored) assert.deepEqual(findings(c.body_html), []);
  });

  it("M2: are refused if nothing is left", async () => {
    const ticket = await newTicket(t.admin);
    for (const body_html of ["<script>alert(1)</script>", "<p>  </p>", "<p>&nbsp;</p>", ""]) expectInvalid(await t.admin.post(`/tickets/${ticket.id}/comments`, { body_html }), "body_html");
    expectInvalid(await t.admin.post(`/tickets/${ticket.id}/comments`, { body_html: "x".repeat(20_001) }), "body_html");
  });
});

describe("the page for printing", () => {
  it("M2: shows plain text as text, and has a strict policy", async () => {
    const ticket = await newTicket(t.admin, { subject: "<img src=x onerror=alert(1)>", requester: { name: '"><script>alert(2)</script>', email: "x@example.test" }, body_html: "<p>Printed text</p>" });
    await newComment(t.admin, ticket.id, "<p>Only for us</p>", "internal");
    const res = await t.admin.get(`/tickets/${ticket.id}/print`);
    expectStatus(res, 200);
    assert.match(res.headers.get("content-type") ?? "", /^text\/html\b/);
    assert.ok(res.text.includes("<p>Printed text</p>"), "the message is missing, or was encoded twice");
    assert.ok(res.text.includes("&lt;img src=x onerror=alert(1)&gt;"), "the subject is plain text, so it must be encoded");
    assert.doesNotMatch(res.text, /<script|<img/i);
    assert.ok(!res.text.includes("Only for us"), "an internal note is on a page that is printed for the customer");
    const csp = res.headers.get("content-security-policy") ?? "";
    for (const part of ["default-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-ancestors"]) assert.ok(csp.includes(part), `the policy has no ${part}: ${csp}`);
    assert.doesNotMatch(csp, /unsafe-|\*/);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  });

  it("M2: is the only answer in HTML", async () => {
    const ticket = await newTicket(t.admin);
    const res = await t.admin.get(`/tickets/${ticket.id}`, { headers: { accept: "text/html" } });
    assert.ok(ok(res).id);
    assert.match(res.headers.get("content-type") ?? "", /^application\/json\b/);
  });
});
