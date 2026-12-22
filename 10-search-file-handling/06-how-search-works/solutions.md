# How Search Works — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Both words occur after stemming. But between "running" and "shoe" there are "of a". The positions 1 and 4 are not neighbours.

**2.** Twice "c" remains. Nobody can tell C, C++ and C# apart. Such words need an exception before splitting.

**3.** The result can at most be as long as the shortest list. Only for these documents do the other lists have to be checked.

## B. Build

**4.** The index knows word → documents, but not document → words. Either analyse the old text again, or go through all lists. Real engines only mark as deleted, and tidy up later.

**5.** OR: combine the keys of both lists. NOT: take away from a set that already exists. NOT alone needs the list of all documents.

**6.** `prefix(start)`, sort by the number of documents, and take five. Better still: suggest what people have really searched for.

**7.** A key per field (`title:shoe`), and the sum of the points with weights. The length must be calculated per field too.

## C. Reason

**8.** Synonyms in the index: fast, but every change needs a new index. Synonyms in the query: changeable at once, with a slower search. Both bring wrong hits if a word has two meanings.

**9.** All words are stop words, so nothing is left. Do not remove stop words. BM25 gives them hardly any weight in any case.

**10.** The number depends on the query and the number of documents. For rare words it is high, for frequent ones low. Limit the number of hits, or require that a certain share of the words occurs.
