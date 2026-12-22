# How Search Works — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Save space
Store differences instead of document numbers (`5, 7, 12` → `5, 2, 5`) as varints. How much smaller does the index of 20,000 documents get?

## 2. Only the best ten
For the top 10 not all hits have to be scored. Read about **WAND** and implement a simple version with the maximum score per word.

## 3. Your own mails
Build an index over a few thousand mails or Markdown files, stored on disk, that opens in under 50 ms. What do you store in which order?

## 4. Another language
Index texts in your mother tongue. Which rules of the English analysis are wrong? What would you need for compound words?
