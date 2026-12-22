# Versioning and Evolution — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Breaking change detector
Compare two JSON Schemas and report breaking changes, separately for requests and responses.

**Hint:** the rules are mirrored. An added required field is breaking in a request and fine in a response.

## 2. Request transformers
The script only downgrades responses. Add upgrades for requests, so old clients can still create orders.

## 3. Deprecation campaign
Write the schedule, emails, headers, dashboard and brownout plan for removing v1 of a real API over six months.

## 4. Replay tests
Record a week of v1 responses (anonymised). Replay the requests against new code and report every difference. Which ones matter?
