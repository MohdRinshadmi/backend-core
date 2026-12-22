# Event-Driven Architecture — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Map of events
Draw all events of an application as a graph: publisher → event → receiver → next event. Look for circles and for events without receivers.

## 2. Copy and catch up
A receiver was off for a week, and the broker keeps events for three days. Write the recovery: full snapshot, then live events, with nothing lost in between.

**Hint:** start listening first and store events. Then load the snapshot with its sequence numbers. Then apply only what is newer.

## 3. Compatibility check
Write a check that compares two JSON Schemas of an event and reports breaking changes. Run it in CI.

## 4. Choreography against orchestration
Build the same four-step order process both ways. Then add one step and one error case. Which needed fewer changes, and which is easier to understand?
