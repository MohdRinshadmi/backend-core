# Infrastructure as Code — Cheat Sheet

```bash
terraform init                         # providers, modules, backend
terraform fmt -check && terraform validate
terraform plan -out=plan.bin           # refresh + diff, saved
terraform show plan.bin                # review it
terraform apply plan.bin               # exactly that plan
terraform plan -refresh-only           # only show drift
terraform state list
terraform state show aws_db_instance.main
terraform output db_endpoint
```

```hcl
terraform {
  required_version = ">= 1.10"
  required_providers { aws = { source = "hashicorp/aws", version = "~> 5.80" } }
  backend "s3" {
    bucket       = "acme-tfstate"
    key          = "production/network.tfstate"
    region       = "eu-central-1"
    encrypt      = true
    use_lockfile = true                 # native S3 locking
  }
}

moved   { from = aws_db_instance.main  to = aws_db_instance.primary }
import  { to = aws_s3_bucket.legacy    id = "acme-legacy-bucket" }
removed { from = aws_instance.old      lifecycle { destroy = false } }   # stop managing, keep it

resource "aws_instance" "app" {
  # …
  lifecycle {
    create_before_destroy = true
    prevent_destroy       = false
    ignore_changes        = [tags["LastSeen"]]
  }
}
```

| Sign | Meaning | Ask |
|---|---|---|
| `+` | create | expected? |
| `~` | in place | restart needed? |
| `-/+` | replace | data lost? gap? |
| `-` | destroy | really? |
