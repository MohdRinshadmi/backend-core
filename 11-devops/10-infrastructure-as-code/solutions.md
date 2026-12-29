# Infrastructure as Code — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** The subnet refers to `${aws_vpc.main.id}`. References form a graph, and Terraform orders it so that every resource comes after what it refers to. The subnet needs the VPC's ID before it can be created.

**2.** The AMI changed too, and `ami` cannot be changed on a running instance. One attribute that forces replacement is enough for the whole resource.

**3.** The refresh read the real security group from the cloud, which no longer matched the configuration. The code is the desired state, so the apply puts it back.

## B. Build

**4.** In `apply`, for `replace` with the flag: create first and store the new ID, then delete the old ID. Destroy first leaves a gap of the create time without the resource. Create first needs a name that allows two at once.

**5.** The subnet (cidr forces new), and everything whose force-new attribute refers to it: the instance and the database (`subnet`). The database replacement is refused because of `prevent_destroy`.

**6.** Set `state["aws_s3_bucket.x"] = { id: existingId, attrs: cloud.things.get(existingId) }` before planning, with a configuration whose attributes match. The plan then has nothing to do.

**7.** `aws_s3_bucket`, plus `aws_s3_bucket_versioning` (`status = "Enabled"`), `aws_s3_bucket_server_side_encryption_configuration` (`sse_algorithm = "aws:kms"` or `AES256`), and `aws_s3_bucket_public_access_block` with all four settings `true`.

## C. Reason

**8.** Do not apply. Find which attribute forces the replacement (`terraform show` the plan): often a changed default in a new provider version or a modified identifier. Fix the code or pin the provider until the plan shows `~`.

**9.** The console change was never put into code, and plans were applied without being read. Put emergency changes into code immediately, run scheduled drift detection with alerts, and require a human review of every plan in production.

**10.** By lifecycle and owner: network (rarely changes), shared data stores, then one state per team or service, per environment. Connect them with outputs and remote state data sources, or with a tool like Terragrunt.
