# Commits and Conventional Commits — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Release bot
Given a repository, open (or print) a release PR that bumps `package.json`, prepends the changelog section, and tags after merge.

**Hint:** this is what release-please does; read its README for the flow.

## 2. Monorepo versions
In a repository with `packages/a` and `packages/b`, compute a separate next version for each package from the commits that touched its files.

## 3. History quality report
For the last 500 commits of a repository, report the share of conventional headers, median header length, commits without a body, and the most common types and scopes.

## 4. Commit splitter
Write a tool that suggests splitting a staged diff into several commits by grouping hunks by file type or directory.
