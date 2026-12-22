# Dependencies and the Supply Chain — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/supply-chain.ts`. Which two attacks does the lock file stop, and which does it not?
2. Which install scripts are there in this repository? Why does `esbuild` need one?
3. Why does a waiting period of 7 days help, although nobody looks at the packages on your behalf?

## B. Build

4. Write a script that compares two lock files and lists new packages, new versions and new install scripts.
5. Set `ignore-scripts=true` in a project, and find out what stops working.
6. Extend `review`: warn if the last version comes from a different maintainer than the previous ones.
7. Create an SBOM for this repository, and find all licences.

## C. Reason

8. Your AI assistant suggests a package you do not know. What do you check before installing it?
9. A package you depend on has not had a release for four years. Is that bad?
10. It becomes known that a version you installed yesterday steals tokens. What do you do in the first hour?
