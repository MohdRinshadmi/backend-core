/** Milestone M6: is hybrid search really better than its two halves? 75 documents, 31 questions, and grades from 0 to 3 in relevance/. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { before, describe, it } from "node:test";
import { requireService } from "../../tools/acceptance-kit.ts";
import { addSearchable, inGroups, newPerson, newSpace, ok, type Person, type Space } from "./helpers.ts";

interface Judgment { query: string; why: string; grades: Record<string, number> }
const load = async <T>(name: string): Promise<T> => JSON.parse(await readFile(new URL(`./relevance/${name}`, import.meta.url), "utf8")) as T;
const TARGET = 0.8;
const FLOOR = 0.3;
const CODE = /\d|svc-/;

/** 1 means that no order would be better. A good result counts more the higher it stands. */
export function ndcgAt10(ranked: string[], grades: Record<string, number>): number {
  const dcg = (list: number[]) => list.slice(0, 10).reduce((sum, g, i) => sum + (2 ** g - 1) / Math.log2(i + 2), 0);
  return dcg(ranked.map((k) => grades[k] ?? 0)) / dcg(Object.values(grades).sort((a, b) => b - a));
}
export const recallAt10 = (ranked: string[], grades: Record<string, number>): number => ranked.slice(0, 10).filter((k) => grades[k]).length / Object.keys(grades).length;
const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;

let ann: Person;
let space: Space;
let judgments: Judgment[];
const keyOf = new Map<string, string>();
const scores: Record<string, { ndcg: number[]; recall: number[]; first: string[] }> = {};
before(async () => {
  await requireService();
  ann = await newPerson("Ann Author");
  space = await newSpace(ann);
  const documents = await load<{ key: string; title: string; content: string }[]>("documents.json");
  judgments = await load<Judgment[]>("judgments.json");
  (await addSearchable(ann, space.id, ...documents.map(({ title, content }) => ({ title, content })))).forEach((d, i) => keyOf.set(d.id, documents[i]!.key));
  for (const mode of ["keyword", "semantic", "hybrid"]) {
    const ranked = await inGroups(judgments, 4, async (j) => ok(await ann.search(j.query, { mode, space_ids: [space.id], limit: 10 })).results.map((r) => keyOf.get(r.document_id)!));
    scores[mode] = { ndcg: ranked.map((r, i) => ndcgAt10(r, judgments[i]!.grades)), recall: ranked.map((r, i) => recallAt10(r, judgments[i]!.grades)), first: ranked.map((r) => r.slice(0, 3).join(", ")) };
  }
});

describe("relevance", () => {
  it("reaches the target, and the whole is more than its parts", (t) => {
    for (const [mode, s] of Object.entries(scores)) t.diagnostic(`${mode.padEnd(9)} nDCG@10 ${mean(s.ndcg).toFixed(3)}   recall@10 ${mean(s.recall).toFixed(3)}`);
    const { keyword, semantic, hybrid } = scores as Record<"keyword" | "semantic" | "hybrid", (typeof scores)[string]>;
    judgments.map((j, i) => ({ j, i })).sort((a, b) => hybrid.ndcg[a.i]! - hybrid.ndcg[b.i]!).slice(0, 10)
      .forEach(({ j, i }) => t.diagnostic(`${hybrid.ndcg[i]!.toFixed(2)} (words ${keyword.ndcg[i]!.toFixed(2)}, meaning ${semantic.ndcg[i]!.toFixed(2)})  ${j.query}  → ${hybrid.first[i]}   (${j.why})`));
    assert.ok(mean(hybrid.ndcg) >= TARGET, `nDCG@10 is ${mean(hybrid.ndcg).toFixed(3)}, but at least ${TARGET} is needed. The worst questions are listed first`);
    assert.ok(mean(hybrid.ndcg) > mean(keyword.ndcg) && mean(hybrid.ndcg) > mean(semantic.ndcg), "one half alone is better than both together. Then the way of combining them does harm");
    assert.ok(mean(hybrid.recall) >= 0.75, `recall@10 is ${mean(hybrid.recall).toFixed(3)}, but at least 0.75 is needed`);
  });

  it("puts exact codes first", () => {
    const codes = judgments.map((j, i) => [j.query, scores.hybrid!.ndcg[i]!] as const).filter(([q]) => CODE.test(q));
    assert.ok(codes.length >= 7);
    assert.ok(mean(codes.map(([, s]) => s)) >= 0.9, `questions with a code: ${codes.map(([q, s]) => `${q} ${s.toFixed(2)}`).join(", ")}`);
  });

  it("leaves nobody without an answer", () => {
    const lost = judgments.map((j, i) => [j.query, scores.hybrid!.ndcg[i]!] as const).filter(([, s]) => s < FLOOR);
    assert.deepEqual(lost.map(([q, s]) => `${q}: ${s.toFixed(2)}`), [], "a good mean must not hide questions that find nothing useful");
  });
});
