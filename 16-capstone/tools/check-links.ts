/**
 * Checks every relative link and heading anchor in Markdown files. External links (http, https, mailto) are not fetched.
 *
 * Run: npx tsx 16-capstone/tools/check-links.ts [file-or-folder ...]
 *   With no arguments it checks 16-capstone/. Exits with 1 if a link is broken.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const capstoneDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const roots = args.length ? args.map((a) => path.resolve(a)) : [capstoneDir];

function markdownFiles(target: string): string[] {
  if (!fs.existsSync(target)) {
    console.error(`No such file or folder: ${target}`);
    process.exit(1);
  }
  if (fs.statSync(target).isFile()) return target.endsWith(".md") ? [target] : [];
  return fs.readdirSync(target, { withFileTypes: true }).flatMap((d) => {
    if (d.name === "node_modules" || d.name.startsWith(".")) return [];
    return markdownFiles(path.join(target, d.name));
  });
}

/** Blank out fenced blocks but keep the line count, so reported line numbers stay right. */
function withoutFences(text: string): string[] {
  let fence: string | null = null;
  return text.split(/\r?\n/).map((line) => {
    const mark = line.match(/^\s*(`{3,}|~{3,})/)?.[1];
    if (mark && fence === null) { fence = mark; return ""; }
    if (mark && fence !== null && mark[0] === fence[0] && mark.length >= fence.length) { fence = null; return ""; }
    return fence === null ? line : "";
  });
}

/** GitHub's rule: lower case, drop everything except letters, digits, spaces, "-" and "_", then spaces become "-". */
function slug(heading: string): string {
  return heading
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, "")
    .replace(/\s/g, "-");
}

const anchorCache = new Map<string, Set<string>>();
function anchorsOf(file: string): Set<string> {
  const cached = anchorCache.get(file);
  if (cached) return cached;
  const anchors = new Set<string>();
  const used = new Map<string, number>();
  const lines = withoutFences(fs.readFileSync(file, "utf8"));
  for (const line of lines) {
    const heading = line.match(/^#{1,6}\s+(.+?)\s*#*$/)?.[1];
    if (heading) {
      const base = slug(heading);
      const n = used.get(base) ?? 0;
      used.set(base, n + 1);
      anchors.add(n === 0 ? base : `${base}-${n}`);
    }
    for (const m of line.matchAll(/<a\s+(?:id|name)="([^"]+)"/g)) anchors.add(m[1]!);
  }
  anchorCache.set(file, anchors);
  return anchors;
}

const LINK = /\[(?:[^\[\]]|\[[^\]]*\])*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;
const EXTERNAL = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

let checked = 0;
let external = 0;
const broken: string[] = [];
const files = [...new Set(roots.flatMap(markdownFiles))];

for (const file of files) {
  withoutFences(fs.readFileSync(file, "utf8")).forEach((raw, i) => {
    // Pair the backticks from left to right and drop the content of each code span. A label that is code stays a link.
    const line = raw.replace(/(`+)(?!`).*?(?<!`)\1(?!`)/g, "code");
    for (const m of line.matchAll(LINK)) {
      const target = m[1]!;
      if (EXTERNAL.test(target)) { external++; continue; }
      checked++;
      const report = (why: string) => broken.push(`${path.relative(process.cwd(), file)}:${i + 1}: ${target} (${why})`);
      const [rawPath, anchor] = target.split("#", 2) as [string, string | undefined];
      let resolved = rawPath ? path.resolve(path.dirname(file), decodeURIComponent(rawPath)) : file;
      if (!fs.existsSync(resolved)) { report("not found"); continue; }
      if (anchor === undefined || anchor === "") continue;
      if (fs.statSync(resolved).isDirectory()) resolved = path.join(resolved, "README.md");
      if (!resolved.endsWith(".md")) continue; // #L10 in a source file
      if (!fs.existsSync(resolved) || !anchorsOf(resolved).has(decodeURIComponent(anchor))) report("no such heading");
    }
  });
}

console.log(`${files.length} Markdown files, ${checked} relative links checked, ${external} external links not fetched.`);
if (broken.length) {
  console.error(`\n${broken.length} broken link(s):`);
  for (const b of broken) console.error(`  - ${b}`);
  process.exit(1);
}
console.log("Links OK.");
