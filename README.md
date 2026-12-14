# Fastest Top-10 Word Frequency Sprint in Node

[![Fastest Top-10 Word Frequency Sprint](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![Rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/zhongkeliu001-ship-it/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636-a1/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![Reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/zhongkeliu001-ship-it/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636-a1/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

`main.ts` (plain JavaScript, Node 22 standard library only) reads the only
file in `/input` and writes the ten most frequent words to
`/output/<id>.out`, one `word count` line each: count descending, ties in
ascending lexicographic (byte) order, shorter prefix first. Fewer than ten
distinct words prints all of them.

## How it works

One pass over the input `Buffer`:

- Words of length ≤ 4 are counted in a direct-indexed `Uint32Array`
  (26 + 26² + 26³ + 26⁴ slots) — no hashing, no string allocation.
- Longer words go into a custom open-addressing hash table storing each
  word's offset/length in the buffer. An FNV-1a hash folded with the length
  only chooses the probe sequence; on a hash+length match the word bytes
  are compared byte by byte, so distinct words colliding under any hash
  (including FNV-1a itself) are never merged, and words like `constructor`
  need no special casing. Counts are `Uint32`, so counts past 65,535 are
  exact. The table grows if it ever passes 75% load.
- The top 10 are picked with a bounded insertion list over the distinct
  words — all distinct words are never sorted. Ties at the 10th place are
  resolved by byte-wise lexicographic comparison, keeping the smallest.

Whitespace is any run of space/tab/LF/CR, including at either end or absent
entirely; the whole file is read at once, so no word is ever split.
