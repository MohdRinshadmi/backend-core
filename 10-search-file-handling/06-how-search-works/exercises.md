# How Search Works — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/inverted-index.ts`. Why is "The running of a shoe shop" found for `run shoe`, but not for the phrase?
2. What does `analyze` do with "C++ & C#"? What does that mean for a search on a forum for programmers?
3. Why does `all` begin with the rarest word?

## B. Build

4. Add `remove(id)` to the index. What makes it expensive?
5. Add OR and NOT.
6. Build a suggestion for typing: the five most frequent words for a beginning.
7. Store titles and texts as separate fields, and count title hits five times.

## C. Reason

8. Users search for "trainers" and find nothing, because you write "sneakers". Name two solutions, and their disadvantages.
9. Searching for "to be or not to be" returns nothing. Why, and what do you change?
10. A colleague wants to show only hits with a score above 2. What do you say?
