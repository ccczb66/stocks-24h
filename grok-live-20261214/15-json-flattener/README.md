# Fastest Nested JSON Flattener to Dotted CSV

Node 22 entry for make.fun competition
`u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce`.
`main.ts` imports `main.mjs`, which reads the single JSON file in
`/input`, flattens nested plain objects into dotted column names
(arrays stay compact JSON, null/missing become empty cells), sorts
columns in JavaScript's default UTF-16 string order, and writes
LF-terminated CSV to `/output`, quoting only fields that hold a
comma, quote, LF, or CR.

Speed: a key-path trie builds each dotted name once per distinct
path (dotted keys merge with the same nested path by name), cells
are stored sparsely per row, dense rows emit via array join, and
sparse rows insertion-sort their few cells and emit comma runs.
