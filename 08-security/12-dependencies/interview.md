# Dependencies and the Supply Chain — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a lock file for?
2. What does `npm audit` do?
3. What does `^` mean in a version?

## Intermediate

4. How do you decide whether to add a package?
5. How do you deal with a long list of findings?
6. What are the dangers of install scripts?

## Advanced

7. How do you protect a CI pipeline against a compromised dependency?
8. What do provenance and an SBOM bring?
9. How do you react when a package in your tree has been compromised?

---

## Answer sketches

<details><summary>Show</summary>

**1.** It fixes versions and checksums of all packages, so that each installation is the same.

**2.** It compares installed versions with a database of known holes. It does not detect unknown ones or malicious packages.

**3.** Newer minor and patch versions are allowed, but not the next major one. With 0.x only new patches.

**4.** Necessity, spread, maintenance, number of transitive packages, licence, install script, and how hard it would be to replace.

**5.** By reachability, production or development, and whether it is already exploited. Update the rest regularly in bundles.

**6.** They run during installation with the rights of the user, also on CI servers with access to secrets.

**7.** `npm ci` without scripts, a job with few rights and no secrets for installation and tests, a separate job for publishing, pinned actions, limited outgoing network, and OIDC in place of stored tokens.

**8.** Provenance proves from which source and which build something comes. An SBOM says what is inside. Together they answer "are we affected?" and "is it genuine?".

**9.** Determine where and when it was installed, isolate those machines, replace secrets, go back to a clean version, check the use of the secrets, and inform those affected.

</details>
