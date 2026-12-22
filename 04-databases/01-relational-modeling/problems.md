# Relational Modeling — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Hotel bookings
Guests book a room for a range of nights. No two bookings for a room may overlap. Prove it with two connections at once.

**Hint:** in Postgres use a `daterange` and an exclusion constraint. In SQLite, store one row per night.

## 2. Reverse engineer
Choose an app you use daily. Draw its ten most important tables, with keys and constraints. Which rule can no constraint enforce?

## 3. History
Prices change. Design tables that answer "what did this cost on 3 March?" and prevent two prices for the same day.

## 4. Clean up
Take a spreadsheet with repeated customer details. Design the tables, write the import, and report every row that breaks a constraint.
