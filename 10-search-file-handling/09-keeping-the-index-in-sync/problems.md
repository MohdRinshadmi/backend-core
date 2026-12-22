# Keeping the Index in Sync — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. The real thing
Postgres, outbox, worker and Elasticsearch in Docker Compose. Make 10,000 random changes, kill worker and cluster in the meantime. In the end a comparison has to show 0 differences.

## 2. Change data capture
Replace the outbox with logical replication (Debezium, or `pgoutput` read by yourself). What becomes simpler, and what harder? What happens if the reader is down for a week?

**Hint:** the replication slot keeps the log, and the disk fills up.

## 3. Documents from five tables
Product, brand, categories, ratings, stock. Who notices which change? How do you calculate the version?

## 4. Large rebuild
200 million documents. Plan duration, load, space and how to continue after a break. When do you carry out the switch, and who decides?
