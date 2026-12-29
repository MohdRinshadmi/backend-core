# Infrastructure as Code — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. A real environment
With Terraform or OpenTofu, create a VPC, a managed Postgres, a container service running your API image, and a load balancer, in a free-tier account or with LocalStack. Destroy it and create it again. How long does it take?

## 2. Import the clickops
Take three resources that were created by hand (a bucket, a DNS record, a security group). Import them with `import` blocks until the plan shows no changes.

**Hint:** `terraform plan -generate-config-out=generated.tf`.

## 3. Drift detection
Run a scheduled `terraform plan -detailed-exitcode` for every state, and alert when the exit code is 2. Then make a console change and measure how long it takes to be noticed.

## 4. Plan review bot
Write a script that reads `terraform show -json plan.bin` and fails the pipeline if any resource with a tag `data=true` would be replaced or destroyed.
