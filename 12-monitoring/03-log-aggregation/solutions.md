# Log Aggregation — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** The node keeps 50 MiB per container. At 3,000 lines of 300 bytes per second, that is about 58 seconds of logs. A 2-minute outage produces twice that. At 1,000 lines/s, 2.9 minutes fit.

**2.** Only `service` and `level` are labels. `status` and `route` are inside the lines, so every line of the selected streams must be decompressed and parsed.

**3.** Each stream is compressed on its own. With 74,000 streams of one or two lines each, there is almost no repetition to compress, and each chunk carries its own overhead.

## B. Build

**4.** No. A disk buffer in the agent protects against a slow or down backend while the agent keeps reading. When the agent itself is down, only the node's rotated files hold the lines.

**5.** About 5 × 4 × 21 = 420 streams, somewhat larger compressed. A query with `route="/checkout"` as a label reads only those streams, far fewer lines. Route has few values, so it can be a label. That is the trade: few-valued fields you filter on often may become labels.

**6.** "A line that starts with whitespace or with `Error`/`TypeError:` belongs to the previous event." It breaks on messages that contain newlines in other places, like a multi-line SQL statement or JSON pretty-printed over several lines.

**7.** `sum by (route) (count_over_time({service="api"} | json | level="error" [1m]))`.

## C. Reason

**8.** Break volume down by service, level and message over time, and find the step change. Usually a debug flag, a new chatty library, or a loop logging per item. Fix at the source, and drop noise in the pipeline until then.

**9.** Ask which logs. Audit and security events: two years in cheap, immutable storage. Application and access logs: weeks. Debug: days. Separate streams and stores per kind, with retention per kind.

**10.** Log-based alerts break when the message changes or the pipeline lags or drops lines, and the absence of lines looks like health. Count failures as a metric in the code, and alert on the failure rate.
