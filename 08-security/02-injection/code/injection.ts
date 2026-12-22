/**
 * Injection in SQL, in a document query and in a shell: each attack, then the version where it does nothing.
 * Run: npx tsx 08-security/02-injection/code/injection.ts
 */
import { execFileSync, execSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";

const db = new DatabaseSync(":memory:");
db.exec(`CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT, hash TEXT, role TEXT);
  INSERT INTO users (email, hash, role) VALUES ('ada@example.com', 'h1', 'admin'), ('bob@example.com', 'h2', 'user');
  CREATE TABLE products (name TEXT, price INT); INSERT INTO products VALUES ('Lamp', 40), ('Desk', 200), ('100% wool', 30)`);

// 1. SQL built from strings. The input becomes part of the command
const unsafeUser = (email: string) => db.prepare(`SELECT id, email, role FROM users WHERE email = '${email}'`).all();
const safeUser = (email: string) => db.prepare("SELECT id, email, role FROM users WHERE email = ?").all(email);
const everyone = "' OR 1=1 --";
console.log("unsafe:", unsafeUser(everyone).length, "users found. safe:", safeUser(everyone).length);
assert.equal(unsafeUser(everyone).length, 2);
assert.equal(safeUser(everyone).length, 0); // looks for a user with exactly this strange address
assert.throws(() => unsafeUser("o'brien@example.com"), /syntax/); // the same bug hurts honest people
assert.equal(safeUser("ada@example.com").length, 1);

// 2. UNION reads other tables
const unsafeSearch = (term: string) => db.prepare(`SELECT name, price FROM products WHERE name LIKE '%${term}%'`).all();
const stolen = unsafeSearch("zzz' UNION SELECT email, hash FROM users --");
console.log("stolen through the product search:", JSON.stringify(stolen));
assert.equal(stolen.length, 2);

// 3. Blind: no data is shown at all, only "found" or "not found". That is enough
const exists = (email: string) => unsafeUser(email).length > 0;
let guessed = "";
for (let pos = 1; pos <= 2; pos++)
  for (const ch of "0123456789abcdefghijklmnopqrstuvwxyz")
    if (exists(`ada@example.com' AND substr(hash, ${pos}, 1) = '${ch}' --`)) { guessed += ch; break; }
console.log("guessed letter by letter from yes and no:", guessed);
assert.equal(guessed, "h1");

// 4. Names of columns cannot be parameters: choose from a list
const sortable: Record<string, string> = { name: "name", price: "price" };
function list(sort: string, direction: string) {
  if (!Object.hasOwn(sortable, sort)) throw new Error("400 unknown sort field");
  return db.prepare(`SELECT name FROM products ORDER BY ${sortable[sort]} ${direction === "desc" ? "DESC" : "ASC"}`).all().map((r) => r.name);
}
assert.deepEqual(list("price", "desc"), ["Desk", "Lamp", "100% wool"]);
assert.throws(() => list("(SELECT hash FROM users)", "asc"), /400/);
assert.throws(() => list("constructor", "asc"), /400/); // hasOwn, not `in`
// With a parameter there is no error, only no sorting: it sorts by a constant text
assert.deepEqual(db.prepare("SELECT name FROM products ORDER BY ?").all("price").map((r) => r.name), ["Lamp", "Desk", "100% wool"]);

// 5. Wildcards: not an attack on the database, but still a surprise
const like = (term: string) => term.replace(/[\\%_]/g, "\\$&");
const search = (term: string) => db.prepare("SELECT name FROM products WHERE name LIKE ? ESCAPE '\\'").all(`%${like(term)}%`).length;
assert.equal(search("%"), 1);
assert.equal(db.prepare("SELECT name FROM products WHERE name LIKE ?").all("%%%").length, 3);

// 6. Second order: stored safely, used unsafely later
db.prepare("INSERT INTO users (email, hash, role) VALUES (?, 'h3', 'user')").run(everyone);
const fromOurOwnDatabase = String(db.prepare("SELECT email FROM users WHERE id = 3").get()!.email);
assert.equal(unsafeUser(fromOurOwnDatabase).length, 3);
console.log("second order: a value from our own database found all", unsafeUser(fromOurOwnDatabase).length, "users");

// 7. Document databases: an object where a text was expected
const docs = [{ email: "ada@example.com", token: "secret-1" }, { email: "bob@example.com", token: "secret-2" }];
const matches = (value: unknown, cond: any) => // as in MongoDB, in small
  cond !== null && typeof cond === "object" ? Object.entries(cond).every(([op, x]) => (op === "$ne" ? value !== x : false)) : value === cond;
const findOne = (q: Record<string, unknown>) => docs.find((d) => Object.entries(q).every(([k, c]) => matches(d[k as keyof typeof d], c)));
const body = JSON.parse('{"email":"ada@example.com","token":{"$ne":null}}');
assert.equal(findOne({ email: body.email, token: body.token })?.email, "ada@example.com"); // logged in without a token
const text = (v: unknown) => { if (typeof v !== "string") throw new Error("400 must be text"); return v; };
assert.throws(() => findOne({ email: text(body.email), token: text(body.token) }), /400/);

// 8. Shell: with a shell, && starts a second program. Without one it is only a character
const name = "ada && echo INJECTED";
const withShell = execSync(`echo hello ${name}`, { encoding: "utf8" }).trim().split(/\r?\n/);
const without = execFileSync(process.execPath, ["-e", "console.log('hello', process.argv[1])", name], { encoding: "utf8" }).trim().split(/\r?\n/);
console.log("with a shell:", withShell, " without:", without);
assert.equal(withShell.length, 2);
assert.deepEqual(without, ["hello ada && echo INJECTED"]);

// 9. Without a shell, an input can still look like an option
const run = (...args: string[]) => { try { return execFileSync(process.execPath, args, { encoding: "utf8", stdio: "pipe" }).trim(); } catch { return "no such file"; } };
const file = "--version"; // a customer may call their file anything
assert.equal(run(file), process.version); // taken as an option
assert.equal(run("--", file), "no such file"); // after -- everything is a name
console.log("a file called --version: without --", run(file), " with --", run("--", file));
