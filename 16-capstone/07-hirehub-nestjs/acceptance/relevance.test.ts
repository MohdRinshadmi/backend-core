/** Milestone M6: are the best results at the top? Sixty jobs, eighteen queries, and grades from 0 to 3 in relevance/. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { before, describe, it } from "node:test";
import { requireService } from "../../tools/acceptance-kit.ts";
import { indexed, inGroups, newJob, newTeam, search, type Job, type Team } from "./helpers.ts";

interface Judgment { query: string; why: string; grades: Record<string, number> }
const load = async <T>(name: string): Promise<T> => JSON.parse(await readFile(new URL(`./relevance/${name}`, import.meta.url), "utf8")) as T;
const TARGET = 0.75;
const FLOOR = 0.4;

/** 1 means that no order would be better. A good result counts more the higher it stands. */
export function ndcgAt10(ranked: string[], grades: Record<string, number>): number {
  const dcg = (list: number[]) => list.slice(0, 10).reduce((sum, g, i) => sum + (2 ** g - 1) / Math.log2(i + 2), 0);
  return dcg(ranked.map((k) => grades[k] ?? 0)) / dcg(Object.values(grades).sort((a, b) => b - a));
}

let t: Team;
let judgments: Judgment[];
const keyOf = new Map<string, string>();
before(async () => {
  await requireService();
  const jobs = await load<({ key: string } & Partial<Job>)[]>("jobs.json");
  judgments = await load<Judgment[]>("judgments.json");
  t = await newTeam();
  await inGroups(jobs, 10, async ({ key, ...fields }) => { keyOf.set((await newJob(t, { ...fields, salary: null })).id, key); });
  await indexed(t, jobs.length, 30_000);
});
const rank = async (q: string) => (await search({ company_id: t.company.id, q, limit: 10 })).data.map((j) => keyOf.get(j.id)!);

describe("relevance", () => {
  it("M6: reaches the target over all queries, and leaves no query behind", async (ctx) => {
    const results = await Promise.all(judgments.map(async (j) => { const ranked = await rank(j.query); return { ...j, ranked, score: ndcgAt10(ranked, j.grades) }; }));
    results.sort((a, b) => a.score - b.score);
    const mean = results.reduce((s, r) => s + r.score, 0) / results.length;
    ctx.diagnostic(`nDCG@10 = ${mean.toFixed(3)} (target ${TARGET})`);
    for (const r of results) ctx.diagnostic(`${r.score.toFixed(2)}  ${r.query.padEnd(22)} ${r.ranked.slice(0, 4).join(", ")}   (${r.why})`);
    assert.ok(mean >= TARGET, `nDCG@10 is ${mean.toFixed(3)}, but at least ${TARGET} is needed. The worst queries are listed first`);
    const lost = results.filter((r) => r.score < FLOOR);
    assert.deepEqual(lost.map((r) => `${r.query}: ${r.score.toFixed(2)}`), [], "a good mean must not hide queries that find nothing useful");
  });

  it("M6: does not depend on the order of the words or on the case", async () => {
    const [a, b] = [await rank("sales manager"), await rank("MANAGER Sales")];
    assert.deepEqual(a.slice(0, 3), b.slice(0, 3));
  });
});
