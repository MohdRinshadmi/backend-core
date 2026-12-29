# OpenTelemetry — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/otel.ts`. Why does the library produce no spans in the first loop, and real spans later, without any change to its code?
2. Why does the simple processor pile up 60,000 spans while the batch processor never holds more than 2,048?
3. Why do both backends receive exactly the same 200 spans?

## B. Build

4. Add a parent-based ratio sampler to the SDK: the root decides with 10% probability, children follow. Check that every kept trace is complete.
5. Add a `k8sattributes`-like processor to the collector pipeline that adds `k8s.pod.name` from a lookup by IP.
6. Add metrics to the mini SDK: a counter whose export is batched every N calls, sharing the same resource.
7. Write the `instrumentation.ts` for a real service with traces and metrics exported over OTLP, with `fs` and `dns` instrumentation disabled.

## C. Reason

8. After adding OpenTelemetry, a service's p99 rises by 15%. What do you check?
9. Your company wants to move from one APM vendor to another. With OTel and a Collector, what has to change, and what not?
10. The Collector gateway crashes under load once a week. What do you configure?
