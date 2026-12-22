# Event Sourcing — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Bank with closing
Accounts for which each year ends with `YearClosed { balance }`, and the next stream begins with it. Show that loading is always quick, and that old years can still be examined.

## 2. Travel in time
Build a page with a slider: the state of an order at any moment, with the events beside it and who triggered them.

## 3. From table to events
Convert an existing table with ten million rows to event sourcing, without downtime. Which event does each old row get?

**Hint:** something honest such as `ImportedFromLegacy { … }`, not an invented history.

## 4. Crypto-shredding
Encrypt personal fields per person with AES-GCM (Module 02). After deleting the key, all projections must still be rebuildable, with "deleted person" instead of the name.
