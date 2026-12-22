# Uploads — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. A complete parser
Extend the parser: header names in any case, `filename*`, limit for the number of parts, quotes in names. Test it against busboy with 10,000 random bodies.

## 2. Slow attackers
Start 500 connections that each send one byte per second. What happens to your server? Which limit helps, without shutting out honest users on the train?

## 3. Uploading a folder
A user uploads 3,000 files at once. How do you design request, progress and errors, if 12 of them fail?

## 4. Same content, same file
Use the hash to store each content only once. When may a file be deleted? What can a user find out if you tell them "we already have this file"?
