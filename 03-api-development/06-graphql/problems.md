# GraphQL — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. A server from nothing
With the `graphql` package, build users, orders and products on SQLite. Add DataLoader, cursor pagination and typed errors. Print the number of SQL queries per request.

## 2. Cost analysis
Give each field a cost, multiply by list sizes, and refuse queries above a limit before running them. Return the cost to the client.

## 3. Persisted queries
Accept only known query hashes. Extract them from the client's code at build time, and allow GET with caching.

## 4. Federation study
Two services own parts of `User`. Read about federation, and write down what you gain and lose compared with one GraphQL server calling both.
