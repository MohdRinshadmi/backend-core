# Threat Modeling — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. A password reset
Model the whole flow: form, e-mail, link, new password. Find at least twelve threats.

**Hint:** what does the form answer for unknown addresses? Where does the host name in the link come from? What happens to existing sessions?

## 2. Attack trees
Put "read all customer data" at the top, and below it all the ways that lead there. Estimate what each one costs the attacker. Which is the cheapest?

## 3. The model as code
Extend the script: read the parts from a YAML file, require a decision for each threat on a crossing flow, and let the pipeline fail if one is missing.

## 4. Practise an incident
Play through for one hour: "An access key of ours is on a public website." Who does what, in which order? Write down everything that was missing.
