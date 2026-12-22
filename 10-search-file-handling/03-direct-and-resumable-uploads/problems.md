# Direct and Resumable Uploads — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. The complete way
With MinIO: form, presigned URL, upload with progress, check, thumbnail in a job, display. Then close the browser at each point, and show that nothing remains lying around.

## 2. tus against S3
A tus server that passes on the incoming bytes as multipart parts to S3. What do you do with a rest that is smaller than 5 MiB?

**Hint:** keep it as an object of its own until more arrives.

## 3. Pause in the browser
Upload with pause and continue, also after reloading the page. How do you recognise that it is still the same file?

## 4. Against abuse
Somebody uses your service as free storage for films. Which limits do you build in, and at which points?
