// Fastest Top-10 Word Frequency Sprint in Node.
// Exact counts only: hash hits are always verified byte-for-byte, so
// colliding words (and 'constructor') can never merge.
// Reads the only file in /input, writes /output/<id>.out.
// Plain JavaScript (Node 22 runs main.ts by stripping types; none are used).
//
// Method: one pass over the input Buffer.
//  - Words of length <= 4 are counted in a direct-indexed array
//    (26 + 26^2 + 26^3 + 26^4 slots), no hashing at all.
//  - Longer words go into a custom open-addressing hash table keyed by
//    the word's offset/length in the buffer. The FNV-1a hash (folded
//    with the length) only picks the probe sequence; on a hash+length
//    match the word bytes themselves are compared byte by byte, so
//    distinct words that collide under any hash are never merged.
//  - The top 10 are selected with a bounded insertion list over the
//    distinct words (count descending, then lexicographic ascending),
//    never sorting all distinct words. Lexicographic comparison is
//    byte-wise over the buffer, shorter prefix first.
'use strict';
const fs = require('fs');

const name = fs.readdirSync('/input')[0];
const buf = fs.readFileSync('/input/' + name);
const n = buf.length;

// Short words (length 1..4): direct counts.
const shortCounts = new Uint32Array(475254); // 26+676+17576+456976
const shortOff = new Int32Array(475254); // first-occurrence offset
const shortSeen = [];

// Long words (length >= 5): open-addressing table.
let cap = 8192;
while (cap < 262144 && cap * 4 < n) cap <<= 1;
let mask = cap - 1;
let offs = new Int32Array(cap).fill(-1);
let lens = new Int32Array(cap);
let hashes = new Int32Array(cap);
let counts = new Uint32Array(cap);
let slots = []; // occupied slot indices, insertion order

function grow() {
  const oldOffs = offs, oldLens = lens, oldHashes = hashes, oldCounts = counts, oldSlots = slots;
  cap <<= 1;
  mask = cap - 1;
  offs = new Int32Array(cap).fill(-1);
  lens = new Int32Array(cap);
  hashes = new Int32Array(cap);
  counts = new Uint32Array(cap);
  slots = new Array(oldSlots.length);
  for (let s = 0; s < oldSlots.length; s++) {
    const os = oldSlots[s];
    let slot = oldHashes[os] & mask;
    while (offs[slot] >= 0) slot = (slot + 1) & mask;
    offs[slot] = oldOffs[os];
    lens[slot] = oldLens[os];
    hashes[slot] = oldHashes[os];
    counts[slot] = oldCounts[os];
    slots[s] = slot;
  }
}

let i = 0;
while (i < n) {
  let b = buf[i];
  if (b <= 32) { i++; continue; } // whitespace: space, tab, LF, CR
  const st = i;
  let h = 2166136261; // FNV-1a offset basis
  while (i < n && (b = buf[i]) > 32) {
    h = Math.imul(h ^ b, 16777619); // FNV prime
    i++;
  }
  const len = i - st;
  if (len <= 4) {
    let idx = buf[st] - 97;
    if (len >= 2) idx = 26 + idx * 26 + (buf[st + 1] - 97);
    if (len >= 3) idx = 702 + (idx - 26) * 26 + (buf[st + 2] - 97);
    if (len === 4) idx = 18278 + (idx - 702) * 26 + (buf[st + 3] - 97);
    if (shortCounts[idx] === 0) {
      shortSeen.push(idx);
      shortOff[idx] = st;
    }
    shortCounts[idx]++;
    continue;
  }
  let x = h ^ len;
  x ^= x >>> 16;
  let slot = x & mask;
  for (;;) {
    const o = offs[slot];
    if (o < 0) {
      offs[slot] = st;
      lens[slot] = len;
      hashes[slot] = x;
      counts[slot] = 1;
      slots.push(slot);
      if (slots.length * 4 > cap * 3) grow(); // safety; not hit on sized inputs
      break;
    }
    if (hashes[slot] === x && lens[slot] === len) {
      let eq = true;
      for (let k = 0; k < len; k++) {
        if (buf[o + k] !== buf[st + k]) { eq = false; break; }
      }
      if (eq) { counts[slot]++; break; }
    }
    slot = (slot + 1) & mask;
  }
}

// Bounded top-10 selection: count descending, word ascending (byte order).
const tOff = new Int32Array(10);
const tLen = new Int32Array(10);
const tCnt = new Uint32Array(10);
let tn = 0;

function cmpWord(o1, l1, o2, l2) {
  const m = l1 < l2 ? l1 : l2;
  for (let k = 0; k < m; k++) {
    const d = buf[o1 + k] - buf[o2 + k];
    if (d !== 0) return d;
  }
  return l1 - l2; // prefix: shorter word first
}

function consider(off, len, c) {
  if (tn === 10) {
    const lc = tCnt[9];
    if (c < lc || (c === lc && cmpWord(off, len, tOff[9], tLen[9]) > 0)) return;
  }
  let j = tn < 10 ? tn : 9;
  while (j > 0) {
    const pc = tCnt[j - 1];
    if (pc < c || (pc === c && cmpWord(tOff[j - 1], tLen[j - 1], off, len) > 0)) {
      tOff[j] = tOff[j - 1];
      tLen[j] = tLen[j - 1];
      tCnt[j] = pc;
      j--;
    } else break;
  }
  tOff[j] = off;
  tLen[j] = len;
  tCnt[j] = c;
  if (tn < 10) tn++;
}

for (let s = 0; s < slots.length; s++) {
  const slot = slots[s];
  consider(offs[slot], lens[slot], counts[slot]);
}
for (let s = 0; s < shortSeen.length; s++) {
  const idx = shortSeen[s];
  consider(shortOff[idx], idx < 26 ? 1 : idx < 702 ? 2 : idx < 18278 ? 3 : 4, shortCounts[idx]);
}

let out = '';
for (let k = 0; k < tn; k++) {
  out += buf.toString('latin1', tOff[k], tOff[k] + tLen[k]) + ' ' + tCnt[k] + '\n';
}
const id = name.endsWith('.in') ? name.slice(0, -3) : name;
fs.writeFileSync('/output/' + id + '.out', out);
