// The sentence tree, for making-things-up.
//
// `sentenceTree` wraps ./tree.js (unchanged) into the tree of every sentence
// the magpie can write: from a full stop to the first full stop or exclamation
// mark, at most `maxLen` words and marks. tree.js grows every path to a fixed
// depth, straight through a sentence's end, so the wrapper
//   - roots the tree at a stand-in word "^" whose followers are the full
//     stop's, and gives "." and "!" no followers, so a sentence's end is a
//     leaf;
//   - prunes what never ends within maxLen: those nodes collapse onto their
//     last live ancestor (a zero-length branch draws nothing), and the live
//     leaves are re-spread evenly down the box. This leans on tree.js reading
//     each node's x and y when it draws, not when it builds, so every branch
//     keeps its true probability (a pruned row is not renormalised).
// Depth is maxLen + 1, so tree.js's fade on its last column falls past the
// longest sentence rather than on it.

import { tree } from "./tree.js";

export const ROOT = "^";
const ENDS = [".", "!"];

// the book's own sentences, as lowercased token strings ("it watches .")
export function bookSentences(words) {
  const out = new Set();
  let cur = [];
  for (const w of words) {
    cur.push(w);
    if (ENDS.includes(w)) (out.add(cur.join(" ")), (cur = []));
  }
  return out;
}

// Options as tree()'s, plus maxLen (10) and book (a Set from bookSentences).
// `colour(node, { book, path })` gets whether the branch lies on one of the
// book's sentences. Returns tree()'s handle plus
//   live      Set of the nodes on some complete sentence
//   ends      [{ words, p, node, book }] the sentences, likeliest first
//             (words without the root)
//   onBook    node -> the branch is on one of the book's sentences
export function sentenceTree(tl, parent, { rows, maxLen = 10, book, colour, ...opts }) {
  const rows2 = { ...rows, [ROOT]: rows["."], ".": [], "!": [] };
  // which prefixes (as token strings) are on a book sentence
  const bookPrefixes = new Set();
  for (const s of book) {
    const ws = s.split(" ");
    for (let k = 1; k <= ws.length; k++) bookPrefixes.add(ws.slice(0, k).join(" "));
  }
  const pathOf = (n) => {
    const ws = [];
    for (let m = n; m.parent; m = m.parent) ws.unshift(m.word);
    return ws;
  };
  const onBook = (n) => bookPrefixes.has(pathOf(n).join(" "));
  const T3 = tree(tl, parent, {
    ...opts,
    rows: rows2,
    root: ROOT,
    depth: maxLen + 1,
    colour: colour ? (n) => colour(n, { book: onBook(n) }) : undefined,
  });

  // live: on a path that ends within maxLen
  const live = new Set();
  const mark = (n) => {
    let ok = n.parent && ENDS.includes(n.word) && n.depth <= maxLen;
    for (const k of n.kids) ok = mark(k) || ok;
    if (ok) live.add(n);
    return ok;
  };
  mark(T3.root);
  live.add(T3.root);

  // re-spread the live leaves down the box; the dead collapse onto their parent
  const { y0: Y0, y1: Y1 } = T3.box;
  let leaves = 0;
  const place = (n) => {
    n.leaf0 = leaves;
    const kids = n.kids.filter((k) => live.has(k));
    if (!kids.length) leaves++;
    else kids.forEach(place);
    n.leaves = leaves - n.leaf0;
  };
  place(T3.root);
  const LH = (Y1 - Y0) / leaves;
  for (const n of T3.nodes) {
    if (live.has(n)) n.y = Y0 + (n.leaf0 + n.leaves / 2) * LH;
    else ((n.x = n.parent.x), (n.y = n.parent.y));
  }

  const ends = T3.sentences(ENDS)
    .filter((s) => live.has(s.node))
    .map((s) => {
      const words = s.words.slice(1);
      return { ...s, words, book: book.has(words.join(" ")) };
    });
  return { ...T3, live, ends, onBook, leaves, liveNodes: T3.nodes.filter((n) => live.has(n)) };
}
