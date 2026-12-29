# Topic 10 — Infrastructure as Code

> If a server, a database or a firewall rule exists only because somebody clicked it into being, nobody can review it, repeat it or explain it a year later.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 10 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

**An architect's blueprint and the building register.**

The blueprint says what the building should look like (**configuration**). The register lists what was actually built, with the official number of each part (**state**). And there is the building itself (**the cloud**).

Before a renovation, an inspector walks through the building and updates the register (**refresh**), then lists what must change to match the blueprint (**plan**): new walls, a repainted door, a window that cannot be enlarged but must be replaced.

If a tenant knocks a hole in a wall without asking, the next inspection finds it (**drift**). If two builders work from two copies of the register at the same time, one of them builds a second staircase that nobody has on paper (**no lock**).

And renaming "the kitchen" to "the cooking room" on the blueprint should not mean tearing out the kitchen and building a new one (**moved**).

## The problem

The production database was set up two years ago in the cloud console by someone who has since left. Its backup setting is unknown. Staging was "copied by hand" and differs in twelve places nobody can list. A firewall rule was opened "temporarily" for a debugging session.

Infrastructure as code describes all of it in files:

- **Reviewed** in pull requests, like application code.
- **Repeatable**: a new environment or region is a copy of the files.
- **Documented**: the files are the description, and they cannot go out of date without anybody noticing.

## Declarative tools

You describe the result, and the tool works out the steps, like Kubernetes (Topic 04):

| Tool | Language | Notes |
|---|---|---|
| **Terraform** / **OpenTofu** | HCL | The most widely used. One workflow for every cloud and many SaaS products. OpenTofu is the open-source fork from 2023 |
| **Pulumi** | TypeScript, Python, Go | The same model, with loops and functions of a real language |
| **CloudFormation**, **AWS CDK** | YAML, or TypeScript producing it | AWS only, state kept by AWS |
| **Bicep** | Its own language | Azure only |

This lesson uses Terraform. The ideas carry over to all of them.

```hcl
resource "aws_vpc" "main" {
  cidr_block = "10.0.0.0/16"
}

resource "aws_subnet" "a" {
  vpc_id     = aws_vpc.main.id              # a reference: the subnet depends on the VPC
  cidr_block = "10.0.1.0/24"
}

resource "aws_db_instance" "main" {
  engine                  = "postgres"
  engine_version          = "16.4"
  instance_class          = var.db_size
  db_subnet_group_name    = aws_db_subnet_group.main.name
  backup_retention_period = 14
  deletion_protection     = true
  lifecycle { prevent_destroy = true }
}

output "db_endpoint" { value = aws_db_instance.main.endpoint }
```

References build a **graph**. Terraform creates the VPC before the subnet, and destroys in the opposite order.

## Configuration, state and the real world

Terraform works with three things:

| | What it is |
|---|---|
| **Configuration** | Your `.tf` files: the desired state |
| **State** | A file that maps each address (`aws_db_instance.main`) to a real ID (`db-7f3a`), with the last known attributes |
| **The cloud** | What really exists |

`terraform plan` first **refreshes** the state from the cloud, then compares it with the configuration, and lists what must change. `terraform apply` carries it out, in dependency order.

From the script, the first apply and a second plan:

```
  + aws_vpc.main
  + aws_subnet.a
  + aws_security_group.app
  + aws_instance.app
  + aws_db_instance.main
  + aws_s3_bucket.logs
  Plan: 6 to add, 0 to change, 0 to destroy.

  No changes. Your infrastructure matches the configuration.
```

Running it again changes nothing. That is what makes it safe to run often.

## Read the plan

Every change is one of four kinds:

| Sign | Means | Example |
|---|---|---|
| `+` | Create | A new bucket |
| `~` | Update in place | A larger instance size, a changed rule |
| `-/+` | **Replace**: destroy, then create | A new AMI for an instance, a new engine for a database |
| `-` | Destroy | A resource removed from the code |

From the script, the instance size and AMI changed, and the bucket was removed from the code:

```
  -/+ aws_instance.app          ami forces replacement
    - aws_s3_bucket.logs
  Plan: 1 to add, 0 to change, 2 to destroy.
```

Some attributes cannot be changed on a living resource. The provider then plans a replacement. **For a database, a replacement means a new, empty database.** Read every plan before applying it, and treat every `-/+` and `-` as a question.

By default, Terraform destroys first and creates afterwards: a gap without the resource. `lifecycle { create_before_destroy = true }` reverses that, for resources whose names allow two at once.

## Renaming in code

From the script, `aws_db_instance.main` renamed to `aws_db_instance.primary`:

```
    + aws_db_instance.primary
    - aws_db_instance.main
```

To Terraform, a new address is a new resource, and the old one is no longer wanted. The plan **deletes the database and creates an empty one**. And `prevent_destroy` does not help: it was set on the block that is now gone.

Tell the state about the rename instead:

```hcl
moved {
  from = aws_db_instance.main
  to   = aws_db_instance.primary
}
```

Now the plan shows no changes. In the script, `prevent_destroy` does refuse a plan that would *replace* the database while its block still exists.

The same applies when moving resources into a module. `import` blocks do the reverse: they adopt a resource that was created by hand.

## Drift

Somebody changes something in the console. From the script, port 22 opened to the world:

```
    ~ aws_security_group.app    ingress: 443 from 0.0.0.0/0, 22 from 0.0.0.0/0 → 443 from 0.0.0.0/0
```

The next plan finds the difference and the apply reverts it. That is good for the security group, and a surprise for whoever made the change at 3 a.m. during an incident.

- Run `terraform plan` on a **schedule** and alert on any difference.
- Make the console **read-only** for people in production. Changes go through code.
- If an emergency change was needed, put it into the code right after.

## The state

The state is the most delicate part:

- **Keep it remote**, never only on a laptop: an S3 bucket with versioning, GCS, Terraform Cloud.
- **Lock it.** From the script, two pipelines apply at once without a lock: both read the empty state, both create the bucket, and the last write wins. **Two buckets in the cloud, one in the state**, and the orphan runs up costs that nobody owns. With a lock, the second run waits, reads the new state, and finds no changes. The S3 backend has native locking (`use_lockfile = true`), and older setups use a DynamoDB table.
- **It contains secrets**: database passwords, keys, in plain text. Encrypt it, and restrict who can read it.
- **Never edit it by hand.** Use `terraform state mv`, `moved`, `import` and `removed` blocks.
- **Split it.** One state per environment and per component (network, database, apps). A mistake in one cannot destroy everything, and plans stay fast.

## Structure

```
infra/
  modules/
    service/          main.tf variables.tf outputs.tf   (a reusable unit: VPC, DB, cluster)
  envs/
    staging/          main.tf backend.tf terraform.tfvars
    production/       main.tf backend.tf terraform.tfvars
```

Environments call the same modules with different variables: sizes, counts, names. This is the infrastructure side of "build once, promote" (Topic 09): the same code, different inputs.

## In a pipeline

1. A pull request runs `terraform fmt -check`, `validate`, a policy check, and `terraform plan`, and posts the plan as a comment.
2. A person reviews the **plan**, not only the code. A one-line change can plan a replacement.
3. Merging runs `terraform apply` of exactly that plan, with the cloud access coming from OIDC (Topic 08).

**Policy as code** (OPA/Conftest, Checkov, Trivy) refuses plans that break rules before a person even looks: public buckets, databases without encryption, security groups open to the world.

## In production

- **`deletion_protection`** on databases and **`prevent_destroy`** on what must never go away. Both, because they protect against different mistakes.
- **Pin provider and module versions**, and update them by pull request.
- **Tag every resource** with owner, environment and cost centre.
- **Secrets come from a secret manager** (Module 08, Topic 11), not from `.tfvars` in git.
- **One way to change things.** If some changes go through code and some through the console, the code is no longer the truth.

## Common mistakes

- Applying without reading the plan, and replacing a database.
- Renaming or moving resources without `moved` blocks.
- Local state, or remote state without locking.
- One huge state for everything, where a plan takes 20 minutes and every change risks all.
- Secrets in variables committed to git, and a state file readable by everyone.
- Mixing console changes and code, until neither is right.

## Advantages and disadvantages

**Advantages**

- Infrastructure is reviewed, versioned and repeatable.
- New environments and regions in hours instead of weeks.
- Drift and manual changes become visible.

**Disadvantages**

- The state is a delicate, secret-bearing file that must be guarded.
- Plans can hide dangerous replacements in one line.
- Providers lag behind new cloud features, and some resources are awkward to model.

## When to use it, and when not

**Use it when**

- Anything that must exist more than once, survive the person who built it, or be audited: practically all production infrastructure.

**Avoid it when**

- A quick experiment in a sandbox account that will be deleted tomorrow. Even then, writing it as code is often faster the second time.

## Interview questions

**What is the Terraform state, and why does it matter?** It maps each resource in the code to a real resource ID, with its last known attributes. Without it, Terraform cannot know what it manages. It must be remote, locked, encrypted and access-controlled, because it contains secrets and concurrent writes corrupt it.

**How can a small code change destroy a database?** Changing an attribute that cannot be updated in place plans a replacement, and renaming a resource without a `moved` block plans a destroy and a create. Read every plan, use `prevent_destroy` and the provider's deletion protection, and use `moved` blocks for renames.

## Exercises

1. You change an instance's size from `t3.small` to `t3.large`. What does the plan show?
2. Why does `prevent_destroy` not stop the deletion in a rename?

<details><summary>Answers</summary>

1. `~` update in place, if the provider can resize without replacement (usually with a restart).
2. It is a setting on the resource block. After the rename, the old block no longer exists, so nothing protects the old address.
</details>

## Summary

Infrastructure as code describes infrastructure in reviewed, versioned files, and a declarative tool computes the steps to get there. Terraform keeps a state that maps code to real resources, refreshes it, plans creates, updates, replacements and destroys in dependency order, and applies them. Read every plan: replacements and renames can delete data. Use `moved` blocks, `prevent_destroy` and deletion protection. Keep the state remote, locked, encrypted and split. Detect drift on a schedule, and change production only through code.

## Quiz

1. What three things does Terraform compare?
2. What does `-/+` mean in a plan?
3. What happens if two applies run at the same time without a lock?
4. What is a `moved` block for?
5. Why must the state file be protected?

<details><summary>Quiz answers</summary>

1. The configuration, the state, and the real resources in the cloud.
2. Replace: destroy the resource and create a new one, because an attribute cannot be changed in place.
3. Both act on an outdated state. Resources can be created twice, and one of them ends up orphaned and unmanaged.
4. To tell Terraform that a resource has a new address, so it is not destroyed and recreated.
5. It contains secrets in plain text and controls what Terraform believes exists.

</details>

## Runnable code

- [code/terraform.ts](code/terraform.ts): A first apply in dependency order, changes in place and by replacement, drift that gets reverted, a rename that would delete a database, `prevent_destroy`, and two applies without a lock

---

← [Continuous Delivery](../09-continuous-delivery/) · [Module index](../) →
