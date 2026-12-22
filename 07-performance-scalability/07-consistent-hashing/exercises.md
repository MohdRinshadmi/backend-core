# Consistent Hashing — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/ring.ts`. How do the shares change between 1 and 200 points per server?
2. How many of 1,000,000 keys move from 20 to 21 servers, with modulo and with a ring?
3. Why must hash values of keys and servers lie in the same range?

## B. Build

4. Add weights to the ring.
5. Write `getReplicas(key, n)`.
6. Write rendezvous hashing and compare evenness and speed with the ring at 5 and 500 servers.
7. Add bounded loads.

## C. Reason

8. A cache cluster with modulo is to grow from 4 to 8 tonight. What happens, and how do you avoid it?
9. One celebrity has 50 million followers, and their profile is on one server. Will virtual nodes help?
10. You distribute WebSocket rooms by ring over ten servers. One is replaced. What do the users notice?
