# Infrastructure as Code — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/terraform.ts`. Why does the first plan create the VPC before the subnet, and how does it know?
2. Why does the instance get replaced, while the size change alone would have been in place?
3. Why does the plan revert port 22, although nobody changed the code?

## B. Build

4. Add `create_before_destroy` to the script: on replace, create the new resource first, then destroy the old one. Print both orders for the instance.
5. Change the subnet's CIDR in the script. Which resources does the plan replace, and why?
6. Implement an `import` step: adopt a bucket that already exists in the cloud into the state, so that the plan shows no changes.
7. Write the Terraform for a private S3 bucket with versioning, encryption and public access blocked.

## C. Reason

8. A plan for "add a tag" shows `-/+ aws_db_instance.main`. What do you do?
9. During an incident, an engineer doubled a database's size in the console. The next day, a routine apply shrinks it back during peak traffic. What process failed, and how do you fix it?
10. Your whole company's infrastructure is in one state. Plans take 25 minutes, and every team waits for the lock. How do you split it?
