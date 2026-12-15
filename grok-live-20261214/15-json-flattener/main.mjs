import fs from 'node:fs';

const NEEDS_QUOTE = /[",\n\r]/;

function escapeCell(s) {
  if (!NEEDS_QUOTE.test(s)) return s;
  return s.indexOf('"') < 0
    ? '"' + s + '"'
    : '"' + s.replaceAll('"', '""') + '"';
}

const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const inputName = fs.readdirSync(inputDir)[0];
const rows = JSON.parse(fs.readFileSync(inputDir + '/' + inputName, 'utf8'));

// Key-path trie: each distinct path is one node, so the dotted column
// name is built once per path instead of once per field. A dotted key
// and the same nested path are different nodes with the same name;
// assignId merges them into one column by that name.
const root = { kids: Object.create(null), name: '', id: -1 };
const columns = [];
const colIdByName = Object.create(null);
const rowIds = [];
const rowVals = [];
const rowStarts = new Int32Array(rows.length + 1);

function assignId(node) {
  const existing = colIdByName[node.name];
  if (existing === undefined) {
    node.id = columns.length;
    colIdByName[node.name] = node.id;
    columns.push(node);
  } else {
    node.id = existing;
  }
}

function walk(obj, node) {
  for (const key in obj) {
    const v = obj[key];
    let child = node.kids[key];
    if (child === undefined) {
      child = {
        kids: Object.create(null),
        name: node.name === '' ? key : node.name + '.' + key,
        id: -1,
      };
      node.kids[key] = child;
    }
    if (v !== null && typeof v === 'object') {
      if (!Array.isArray(v)) {
        walk(v, child);
        continue;
      }
      if (child.id < 0) assignId(child);
      rowIds.push(child.id);
      rowVals.push(escapeCell(JSON.stringify(v)));
    } else {
      if (child.id < 0) assignId(child);
      rowIds.push(child.id);
      rowVals.push(
        typeof v === 'string' ? escapeCell(v) : v === null ? '' : '' + v,
      );
    }
  }
}

for (let r = 0; r < rows.length; r++) {
  rowStarts[r] = rowIds.length;
  walk(rows[r], root);
}
rowStarts[rows.length] = rowIds.length;

// Default string sort is UTF-16 code-unit order, exactly the spec.
const names = columns.map((c) => c.name).sort();
const ncols = names.length;
const pos = new Int32Array(ncols);
for (let i = 0; i < ncols; i++) pos[colIdByName[names[i]]] = i;
for (let i = 0; i < rowIds.length; i++) rowIds[i] = pos[rowIds[i]];

const pieces = [names.map(escapeCell).join(',') + '\n'];
const commas = ','.repeat(ncols);

for (let r = 0; r < rows.length; r++) {
  const start = rowStarts[r];
  const end = rowStarts[r + 1];
  const count = end - start;
  if (count * 3 >= ncols) {
    const line = new Array(ncols);
    for (let i = start; i < end; i++) line[rowIds[i]] = rowVals[i];
    pieces.push(line.join(',') + '\n');
  } else if (count === 0) {
    pieces.push(commas.slice(0, ncols - 1) + '\n');
  } else {
    // Sparse row: insertion-sort its few cells by column position,
    // then emit comma runs for the empty columns between them.
    const sids = rowIds.slice(start, end);
    const svals = rowVals.slice(start, end);
    for (let i = 1; i < count; i++) {
      const id = sids[i];
      const val = svals[i];
      let j = i - 1;
      while (j >= 0 && sids[j] > id) {
        sids[j + 1] = sids[j];
        svals[j + 1] = svals[j];
        j--;
      }
      sids[j + 1] = id;
      svals[j + 1] = val;
    }
    let line = '';
    let prev = -1;
    for (let j = 0; j < count; j++) {
      const p = sids[j];
      line += commas.slice(0, prev < 0 ? p : p - prev) + svals[j];
      prev = p;
    }
    pieces.push(line + commas.slice(0, ncols - 1 - prev) + '\n');
  }
}

const outName = inputName.endsWith('.in')
  ? inputName.slice(0, -3) + '.out'
  : inputName + '.out';
fs.writeFileSync(outputDir + '/' + outName, pieces.join(''));
