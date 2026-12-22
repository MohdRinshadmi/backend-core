# CQRS — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Projection runner
Write a runner for many projections: own positions, batches, error handling, pausing, rebuilding beside the old one, and a page with the delay of each.

## 2. Search index
Keep a full-text index (SQLite FTS5 or Elasticsearch) up to date from events. Delete it completely and rebuild it while writing continues.

## 3. Measure
Compare a dashboard with nine joins, a materialised view and a projection: reading time, writing time, age of the data, lines of code.

## 4. Consistent across two screens
A user moves a card from list A to list B. Two projections feed the two lists. For a moment the card is in both, or in neither. Which solutions exist?

**Hint:** must these really be two projections?
