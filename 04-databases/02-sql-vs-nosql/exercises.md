# SQL vs NoSQL — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/single-table.ts`. How many items are read for "customer with two latest orders", and how many for "sales by product"?
2. Why does adding an index not help the old questions and the new one equally?
3. Which would you embed in a blog post document: author name, 5 tags, comments?

## B. Build

4. Design keys for "messages in a chat room, newest first" and "rooms of a user".
5. Store products with varying attributes in a relational database.
6. In the script, add "orders of a customer in January".
7. One chat room gets 20,000 messages a second. What happens, and what is the fix?

## C. Reason

8. A start-up with 2,000 users wants Cassandra "to be ready for growth". What do you say?
9. Your app writes an order to Postgres and then to Elasticsearch. The second write fails. What now?
10. A document has been written by four app versions. How do you read it safely?
