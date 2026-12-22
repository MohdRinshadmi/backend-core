# ETags — Resources

## Specifications
- **RFC 9110, sections 8.8 and 13**: validators and conditional requests
- **RFC 6585**: 428 Precondition Required

## Read
- MDN: *ETag* and *HTTP conditional requests*
- GitHub REST docs: conditional requests, as a real example

## Tools
- `curl -H 'If-None-Match: …'`; curl also has `--etag-save` and `--etag-compare`
- DevTools, filtered by status 304

## In this course
- Topic 14 Caching Headers · Module 04 Topic 06 Isolation and Locking
