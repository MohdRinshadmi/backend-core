# Incident Response — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/incidents.ts`. Why does "roll back first" still have a p90 of 76 minutes?
2. In part 2, which duration would you attack first, and how?
3. In part 3, why does the p90 not show the 10-hour outage?

## B. Build

4. Change part 1 so only 40% of incidents are caused by changes. Is rolling back first still better?
5. Add an event type `status` to part 2 and compute the time from first impact to the first public status update.
6. Write a severity classifier: inputs are share of users affected, core or not, data loss, security. Test it on five cases.
7. Write a postmortem for the incident in part 2, with three contributing factors and three action items.

## C. Reason

8. A senior engineer joins the incident call and starts making changes without telling anyone. What should the IC do?
9. The postmortem's only action item is "engineer X will be more careful". What is wrong, and what would be better?
10. Pages per week have doubled. What do you do?
