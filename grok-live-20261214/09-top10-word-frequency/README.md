# Fastest Top-10 Word Frequency Sprint in Node

makefun anchor 613a50d8449bd4af04b1a285a2b197a9b3c83fac round 34804480

Entry for the make.fun competition
`u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636`:
read the single `/input/<id>.in` file of lowercase ASCII words and write
the ten most frequent words to `/output/<id>.out` as `<word> <count>`
lines, count descending, then word lexicographically ascending.

## Approach

One byte-level pass over the input buffer, no per-occurrence strings:

- Words of at most three letters are counted in a direct table indexed by
  their letters (26 + 26^2 + 26^3 slots).
- Longer words are counted in an open-addressing hash table over typed
  arrays (hash, start offset, length, count per slot). Hash hits are
  confirmed by comparing every byte, so collisions can never merge two
  different words.
- The tenth-largest count (typed-array sort of the counts) filters the
  candidates; only those at or above it compete for the ten places, with
  byte-wise lexicographic tie-breaking.
- `require()` instead of `import` for faster startup under Node 22 type
  stripping.

Verified against all four public examples and a naive oracle on
randomized and edge-case inputs. Locally about 2-5x faster than a
latin1-split + Map reference-style implementation on the practice file
and on synthetic replicas of the described hidden test shapes.
