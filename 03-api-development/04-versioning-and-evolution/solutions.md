# Versioning and Evolution — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Classify

**1.** Safe; breaking; breaking; safe; breaking for clients that check for 404.

**2.** Technically yes, if clients corrected for it themselves. Announce it, and consider a version if the amount matters to them.

**3.** "New fields may be added at any time; ignore those you do not know."

## B. Build

**4.** Change the core's format to the new one, then add one step whose `down` turns the object back into `customer_id`. Existing steps stay as they are.

**5.** In the function that reads the version. Count by version and client ID, as the script does.

**6.** 400 with the list of supported versions, not a silent fallback to the newest.

**7.** A client that never mentions a version keeps working when you publish a new one.

## C. Reason

**8.** Add `address_v2` next to the string, accept both, fill the old one from the new, move clients, measure, then remove.

**9.** Old shapes must work for years, or the app needs a forced-update mechanism from its first release.

**10.** Find out who it is first. 0.1% may be your largest customer's nightly invoicing.
