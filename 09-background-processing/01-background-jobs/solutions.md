# Background Jobs — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** The order was committed, but the mail existed only as a timer in the memory of the process that was killed.

**2.** Resizing the avatar. Checking the password and reading the basket are needed for the answer. Logging the login is one quick insert, so do it directly.

**3.** The order exists when the answer is sent, and the mail is a side effect. The export does not exist yet. It has only been accepted.

## B. Build

**4.** An object from type to function. An unknown type must be an error that somebody sees, not silently `done`.

**5.** Store the full error for yourself and a fixed, readable text for the client, for example "The file could not be created".

**6.** Keep the connections by job ID, and send an event when the state changes. With several servers you need publish/subscribe in between.

**7.** Store `user_id` with the job and compare it. Answer 404 for other people's jobs, so that nobody can find out which IDs exist.

## C. Reason

**8.** Every deploy ends the process, and so does scaling down. And even without a crash, nobody repeats a mail that failed because of a timeout.

**9.** It depends on the meaning. For an invoice it is right, because the price at the time of the order counts. For a price alert it is wrong, because the current one counts.

**10.** An alarm. Errors used to appear in the request. Now they need a count of failed jobs and the age of the oldest one.
