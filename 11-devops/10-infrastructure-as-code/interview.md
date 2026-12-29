# Infrastructure as Code — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is infrastructure as code?
2. What does `terraform plan` do?
3. What is the difference between `~` and `-/+` in a plan?

## Intermediate

4. What is the state, and where should it live?
5. How do you rename a resource without destroying it?
6. What is drift, and how do you detect it?

## Advanced

7. Why does the state need a lock?
8. How would you structure Terraform for several environments and teams?
9. How do you protect critical data stores from accidental deletion?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Describing infrastructure in versioned, reviewed files, and letting a tool create and change it to match.

**2.** It refreshes the state from the real resources, compares with the configuration, and lists what would be created, changed, replaced or destroyed.

**3.** `~` updates the resource in place. `-/+` destroys it and creates a new one, because an attribute cannot be changed in place.

**4.** A mapping from code addresses to real resource IDs with their attributes. Remote, versioned, locked, encrypted, with restricted access.

**5.** With a `moved` block (or `terraform state mv`), so the existing resource keeps its state under the new address.

**6.** Differences between the real resources and the code, from changes outside it. Detect it with scheduled plans and alerts.

**7.** Two concurrent applies act on the same outdated state. Resources get created twice or changes are lost, and the state ends up wrong.

**8.** Shared modules, one state per environment and component, the same code with different variables, plans on pull requests and applies on merge.

**9.** Provider deletion protection, `prevent_destroy`, reviewed plans, policies that block destroys, separate states for data stores, and backups.

</details>
