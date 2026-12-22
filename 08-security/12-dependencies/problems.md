# Dependencies and the Supply Chain — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Fewer packages
Take a project and reduce the number of installed packages by a third, without losing a function. Which could Node replace by now?

**Hint:** `fetch`, `node:test`, `util.parseArgs`, `--env-file`, `crypto.randomUUID`.

## 2. Your own proxy
Set up Verdaccio as a registry in between. Only allow packages older than seven days, and a list of permitted install scripts. What happens if the proxy fails?

## 3. Reachable or not?
Write a program that reports for each finding of `npm audit` whether the package is imported from production code, and through which path.

## 4. A repeatable build
Build the same container image twice on two machines, and get the same digest. What stands in the way?

**Hint:** time stamps, order of files, versions of the base image.
