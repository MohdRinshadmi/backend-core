# Distributed Tracing — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Trace a real system
Run three Node services and Postgres with Docker Compose, instrument them with OpenTelemetry auto-instrumentation, and send traces to Jaeger. Find the slowest span of a checkout.

## 2. Through a queue
Add a BullMQ (or SQLite) job queue between two services, and keep the trace whole from the HTTP request to the job's end. Show producer and consumer spans in one trace.

**Hint:** inject into the job's data, extract in the worker, and use a span link if one job serves many requests.

## 3. Tail sampling in a collector
Configure the OpenTelemetry Collector's `tail_sampling` processor to keep all errors, all traces over 500 ms and 2% of the rest. Measure the share of spans kept.

## 4. Find the N+1
Write a handler that loads 50 orders and their items one by one. Find it from the trace alone, fix it, and compare the waterfalls.
