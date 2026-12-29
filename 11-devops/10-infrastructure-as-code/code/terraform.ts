/**
 * Terraform in miniature: configuration, state and the real cloud; a plan that creates, updates, replaces and destroys
 * in dependency order; drift that gets reverted; a rename that would delete a database; and why state needs a lock.
 * Run: npx tsx 11-devops/10-infrastructure-as-code/code/terraform.ts
 */
import assert from "node:assert/strict";

type Attrs = Record<string, string | number>;
type Resource = { type: string; attrs: Attrs; preventDestroy?: boolean };
type Config = Record<string, Resource>; // address → resource. "${aws_vpc.main.id}" refers to another one
type State = Record<string, { id: string; attrs: Attrs }>;
const FORCES_NEW: Record<string, string[]> = { aws_vpc: ["cidr"], aws_subnet: ["cidr", "vpc"], aws_security_group: ["vpc"], aws_db_instance: ["engine", "subnet"], aws_instance: ["ami", "subnet"], aws_s3_bucket: ["name"] };

// ── The cloud: the real world. Terraform only knows it through the state, until it refreshes ──
class Cloud {
  things = new Map<string, Attrs>();
  private next = 1;
  create(type: string, attrs: Attrs) { const id = `${type.replace("aws_", "")}-${this.next++}`; this.things.set(id, { ...attrs }); return id; }
}
const refs = (r: Resource) => Object.values(r.attrs).flatMap((v) => [...String(v).matchAll(/\$\{([\w.]+)\.id\}/g)].map((m) => m[1]));
function order(config: Config) { // dependencies first
  const done: string[] = [];
  const visit = (a: string) => { if (done.includes(a)) return; refs(config[a]).forEach(visit); done.push(a); };
  Object.keys(config).forEach(visit);
  return done;
}

type Action = { address: string; kind: "create" | "update" | "replace" | "destroy"; why?: string };
function plan(config: Config, state: State, cloud: Cloud) {
  for (const [address, s] of Object.entries(state)) { // refresh: ask the cloud what really exists
    const real = cloud.things.get(s.id);
    if (real) s.attrs = { ...real }; else delete state[address];
  }
  const actions: Action[] = [], changing = new Set<string>();
  for (const address of order(config)) {
    const want = config[address], have = state[address];
    if (!have) { actions.push({ address, kind: "create" }); changing.add(address); continue; }
    const diff = Object.keys(want.attrs).filter((k) => {
      const v = String(want.attrs[k]), ref = v.match(/^\$\{([\w.]+)\.id\}$/)?.[1];
      return ref ? changing.has(ref) || state[ref]?.id !== have.attrs[k] : v !== String(have.attrs[k]);
    });
    if (!diff.length) continue;
    const forced = diff.filter((k) => FORCES_NEW[want.type]?.includes(k));
    if (forced.length && want.preventDestroy) throw new Error(`${address} has prevent_destroy, but the plan would replace it (${forced.join(", ")} changed)`);
    actions.push(forced.length ? { address, kind: "replace", why: `${forced.join(", ")} forces replacement` } : { address, kind: "update", why: diff.map((k) => `${k}: ${have.attrs[k]} → ${want.attrs[k]}`).join(", ") });
    if (forced.length) changing.add(address);
  }
  for (const address of Object.keys(state).filter((a) => !config[a]).reverse()) actions.push({ address, kind: "destroy" });
  return actions;
}
function apply(config: Config, state: State, cloud: Cloud, actions: Action[]) {
  const resolve = (attrs: Attrs) => Object.fromEntries(Object.entries(attrs).map(([k, v]) => [k, String(v).replace(/\$\{([\w.]+)\.id\}/g, (_, a) => state[a].id)]));
  for (const a of actions) {
    if (a.kind === "destroy" || a.kind === "replace") { cloud.things.delete(state[a.address].id); if (a.kind === "destroy") delete state[a.address]; }
    if (a.kind === "create" || a.kind === "replace") { const attrs = resolve(config[a.address].attrs); state[a.address] = { id: cloud.create(config[a.address].type, attrs), attrs }; }
    if (a.kind === "update") { const attrs = resolve(config[a.address].attrs); cloud.things.set(state[a.address].id, attrs); state[a.address].attrs = attrs; }
  }
}
const SIGN = { create: "  +", update: "  ~", replace: "-/+", destroy: "  -" };
const show = (actions: Action[]) => {
  for (const a of actions) console.log(`  ${SIGN[a.kind]} ${a.address.padEnd(26)}${a.why ?? ""}`);
  const n = (k: string) => actions.filter((a) => a.kind === k || (a.kind === "replace" && k !== "update")).length;
  console.log(actions.length ? `  Plan: ${n("create")} to add, ${n("update")} to change, ${n("destroy")} to destroy.` : "  No changes. Your infrastructure matches the configuration.");
};

const config: Config = {
  "aws_instance.app": { type: "aws_instance", attrs: { ami: "ami-node22-v1", size: "t3.small", subnet: "${aws_subnet.a.id}", sg: "${aws_security_group.app.id}" } },
  "aws_db_instance.main": { type: "aws_db_instance", attrs: { engine: "postgres16", size: "db.t3.medium", subnet: "${aws_subnet.a.id}" }, preventDestroy: true },
  "aws_security_group.app": { type: "aws_security_group", attrs: { vpc: "${aws_vpc.main.id}", ingress: "443 from 0.0.0.0/0" } },
  "aws_subnet.a": { type: "aws_subnet", attrs: { vpc: "${aws_vpc.main.id}", cidr: "10.0.1.0/24" } },
  "aws_vpc.main": { type: "aws_vpc", attrs: { cidr: "10.0.0.0/16" } },
  "aws_s3_bucket.logs": { type: "aws_s3_bucket", attrs: { name: "acme-logs" } },
};
const cloud = new Cloud(), state: State = {};

// 1. The first apply creates everything, dependencies first. The second finds nothing to do
console.log("terraform apply (first time)");
let actions = plan(config, state, cloud);
show(actions);
apply(config, state, cloud, actions);
const pos = (address: string) => actions.findIndex((a) => a.address === address);
assert.ok(pos("aws_vpc.main") < pos("aws_subnet.a") && pos("aws_subnet.a") < pos("aws_db_instance.main") && pos("aws_security_group.app") < pos("aws_instance.app"));
console.log("terraform plan (again)");
show(plan(config, state, cloud));
assert.equal(plan(config, state, cloud).length, 0);

// 2. Changes: one in place, one that forces a new instance, one removed resource
config["aws_instance.app"].attrs.size = "t3.medium";
config["aws_instance.app"].attrs.ami = "ami-node22-v2";
delete config["aws_s3_bucket.logs"];
console.log("\nsize and AMI changed, bucket removed from the code");
actions = plan(config, state, cloud);
show(actions);
assert.deepEqual(actions.map((a) => `${a.kind} ${a.address}`), ["replace aws_instance.app", "destroy aws_s3_bucket.logs"]);
apply(config, state, cloud, actions);

// 3. Drift: somebody opens SSH to the world in the console. The next plan sees it and puts it back
const sgId = state["aws_security_group.app"].id;
cloud.things.get(sgId)!.ingress = "443 from 0.0.0.0/0, 22 from 0.0.0.0/0";
console.log("\nsomebody opened port 22 in the console");
actions = plan(config, state, cloud);
show(actions);
apply(config, state, cloud, actions);
assert.equal(cloud.things.get(sgId)!.ingress, "443 from 0.0.0.0/0");

// 4. Renaming in code is "delete the old, create a new", unless the state is told (a moved block)
const renamed: Config = { ...config, "aws_db_instance.primary": config["aws_db_instance.main"] };
delete renamed["aws_db_instance.main"];
console.log("\naws_db_instance.main renamed to .primary in the code, without a moved block");
const rename = plan(renamed, structuredClone(state), cloud);
show(rename);
assert.ok(rename.some((a) => a.kind === "destroy" && a.address === "aws_db_instance.main")); // the database and all its data
console.log("  prevent_destroy does not help here: it was set on the block that is now gone");
const moved = structuredClone(state); moved["aws_db_instance.primary"] = moved["aws_db_instance.main"]; delete moved["aws_db_instance.main"];
console.log("  with moved { from = aws_db_instance.main, to = aws_db_instance.primary }:");
show(plan(renamed, moved, cloud));
config["aws_db_instance.main"].attrs.engine = "mysql8";
assert.throws(() => plan(config, state, cloud), /prevent_destroy/);
console.log("  changing the engine of the protected database: refused, prevent_destroy");
config["aws_db_instance.main"].attrs.engine = "postgres16";

// 5. Two pipelines apply at the same time, without a lock on the state
{
  const cloud2 = new Cloud(), shared: { state: State } = { state: {} };
  const want: Config = { "aws_s3_bucket.assets": { type: "aws_s3_bucket", attrs: { name: "acme-assets" } } };
  const runner = (c: Cloud) => { const local = structuredClone(shared.state); return { local, actions: plan(want, local, c) }; };
  const [a, b] = [runner(cloud2), runner(cloud2)]; // both read the state before either has written
  apply(want, a.local, cloud2, a.actions); shared.state = a.local;
  apply(want, b.local, cloud2, b.actions); shared.state = b.local; // the last write wins
  const orphans = [...cloud2.things.keys()].filter((id) => !Object.values(shared.state).some((s) => s.id === id));
  console.log(`\ntwo applies at once, no lock: ${cloud2.things.size} buckets in the cloud, ${Object.keys(shared.state).length} in the state, orphaned: ${orphans.join(", ")}`);
  assert.equal(orphans.length, 1);
  const cloud3 = new Cloud(); shared.state = {};
  for (let i = 0; i < 2; i++) { const r = runner(cloud3); apply(want, r.local, cloud3, r.actions); shared.state = r.local; } // with a lock: the second reads after the first has written
  console.log(`with a lock, one after the other: ${cloud3.things.size} bucket, the second run found no changes`);
  assert.equal(cloud3.things.size, 1);
}
