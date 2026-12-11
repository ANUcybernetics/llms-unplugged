// The Agentic AI beat, shared by agentic-ai-grid and
// agentic-ai-ledger (scripts ops/video/scripts/agentic-ai-*.md).
// The two videos differ only in the model (the magpie grid and a d10, or the
// magpie's ledger sheets and the cup); everything the harness does is here, so
// the siblings stay siblings:
//
// - desk(): the right-hand side of the desk both videos share: the paper strip
//   (notebook, pencil), the phone parked off the right edge, the rolled/drawn
//   punctuation tile that waits while the tool runs
// - writeWalk(): ". here comes the dog" written as the loop runs (line 0)
// - pending(): the punctuation tile lifts out of the model and waits on the
//   paper (the end of line 3)
// - toolCall(): the text message to three friends and the first reply (line 4)
// - splice(): the reply written whole, then the waiting tile (line 5)
// - backfill(): a slow reply; leave a gap, carry on, fill it in later (line 7)
// - harnessLoop() / harness(): the loop with a person at its centre, then the
//   person replaced by software (lines 8 and 9)
//
// Every function adds tweens at absolute times the caller's timing.json gives;
// nothing here reads a clock. The friend's reply is the script's invented one.

const K = () => window.KIT;

export const WALK = [".", "here", "comes", "the", "dog"];
export const REPLY = ["and", "it", "wants", "my", "sandwich"];
// the paper's second row: the reply between brackets (shown only when the
// reply is slow), the waiting full stop, and the words the pencil carries on
// with (". it" from the full stop's row, then "watches ." in the back-fill)
const ROW2 = ["[", ...REPLY, "]", ".", "it", "watches", "."];
const R2 = { open: 0, reply: [1, 2, 3, 4, 5], close: 6, stop: 7, it: 8, watches: 9, stop2: 10 };

// the geometry both videos share, in scene coordinates (the scene is the
// 1920x890 space above the caption band)
export const NOTE = { x: 940, y: 560, w: 920, h: 310, size: 40, rowH: 100, pad: 30 };
export const PHONE = { x: 1440, y: 0, w: 440, h: 545 };

let styled = false;
function style() {
  if (styled) return;
  styled = true;
  K().el(
    "style",
    {
      text: `
      .ag-text { position: absolute; display: flex; flex-wrap: wrap; align-content: center; justify-content: center; column-gap: 0.28em; text-align: center; font-family: var(--font-ui); line-height: 1.25; color: var(--text); }
      .ag-dot { position: absolute; width: 14px; height: 14px; border-radius: 50%; background: var(--gold-2); }
      .ag-pen path.line { fill: var(--desk); }
      .ag-fly { position: absolute; left: 0; top: 0; }
      .ag-slot { position: absolute; left: 0; top: 0; border: 4px dashed var(--gold-2); }
      .pencil .w.p { vertical-align: -0.3em; }
      `,
    },
    document.head,
  );
}

// ------------------------------------------------------------------ objects

// The paper strip: rows of pencil words (punctuation as symbol tiles), each
// word hidden until written, with its scene position for things flying in.
function notebook(scene, rows, G = NOTE) {
  const k = K();
  const paper = k.paper(scene, { x: G.x, y: G.y, w: G.w, h: G.h });
  const lines = rows.map((words, r) => {
    const line = k.pencilLine(paper.el, words, { x: G.pad, y: G.pad + r * G.rowH, size: G.size });
    words.forEach((w, i) => {
      if (!k.isPunct(w)) return;
      const s = line.words[i];
      s.textContent = "";
      s.classList.add("p");
      k.punctTile(s, w);
    });
    return line;
  });
  // where word i of row r sits, in scene coordinates (its box's top left)
  const pos = (r, i) => {
    const s = lines[r].words[i];
    return {
      x: G.x + G.pad + s.offsetLeft,
      y: G.y + G.pad + r * G.rowH + s.offsetTop,
      w: s.offsetWidth,
      h: s.offsetHeight,
    };
  };
  return { el: paper.el, lines, pos, G };
}

// The kit's line pencil, its point at the layer's origin, lying up and to the
// right of the point it writes at.
// Its outline is knocked out of the desk colour so it reads over the white paper
// it writes on (white lines alone vanish there).
function pencil(scene) {
  const p = K().pencil(scene, { len: 230, angle: -38, width: 18 });
  p.el.classList.add("ag-pen");
  return p.el;
}

// K.glint for a shape in a scaled viewBox (an iconoir icon's 24 units drawn at
// hundreds of px): the glint's stroke is non-scaling, so its dashes are
// measured on screen, and a dash sized in user units comes out that many times
// too short. Rescale the runs to screen length; the kit's draw reads r.L.
export function glint(tl, el, opts = {}) {
  const sv = el.ownerSVGElement,
    k = sv.width.baseVal.value / (sv.viewBox.baseVal?.width || sv.width.baseVal.value);
  const seg = opts.seg ?? 0.09;
  const runs = K().glint(tl, el, opts);
  for (const r of runs) {
    r.L *= k;
    r.o.style.strokeDasharray = `${seg * r.L} ${r.L}`;
  }
  return runs;
}

// A chat bubble (iconoir's, in line) with its text centred on the circle's
// centre, not the tail's; `words` are spans, hidden, to type in one by one.
function bubble(parent, words, { x, y, size, gold = false, box, fontSize = 24 }) {
  const k = K();
  const b = k.icon(parent, "chat-bubble", { x, y, size, gold });
  b.paths[0].setAttribute("visibility", "hidden"); // the icon's own dots
  const c = (12 / 24) * size;
  const text = k.el(
    "div",
    {
      class: "ag-text",
      style: {
        left: `${c - box / 2}px`,
        top: `${c - box / 2}px`,
        width: `${box}px`,
        height: `${box}px`,
        fontSize: `${fontSize}px`,
      },
    },
    b.el,
  );
  const spans = words.map((w) => k.el("span", { text: w }, text));
  return { el: b.el, outline: b.paths[1], text, spans, c };
}

// The phone and the people it texts, in line: a phone outline, the message
// in a bubble above it, three friends beside it, and the reply in a gold
// bubble. All in one layer at G (its top left), parked off the right edge
// until it slides in. The bubbles' tails point at the phone. The message is
// "What comes next?" then the sentence so far in quotes, or with `textFirst`
// the sentence so far followed by "What comes next?".
function phone(scene, S, G = PHONE, textFirst = false) {
  const k = K();
  const el = k.layer(scene, S.W + 140, G.y);
  // the phone: iconoir's 24-unit box, its body 10 x 16 units at (7, 4)
  const PS = 336;
  const ph = k.icon(el, "smartphone-device", {
    x: 10 - (7 / 24) * PS,
    y: 300 - (4 / 24) * PS,
    size: PS,
  });
  const ASK = ["What", "comes", "next?"];
  const words = textFirst
    ? ["here", "comes", "the", "dog\u2026", ...ASK]
    : [...ASK, "\u201chere", "comes", "the", "dog\u2026\u201d"];
  const out = bubble(el, words, {
    x: 59,
    y: 21,
    size: 300,
    box: 176,
    fontSize: 25,
  });
  k.set(out.el, { opacity: 0 });
  k.set(out.spans, { opacity: 0 });
  // three friends (or group chats)
  const contacts = [0, 1, 2].map((i) => {
    const u = k.icon(el, "user", { x: 356, y: 22 + i * 92, size: 72 });
    k.set(u.el, { opacity: 0 });
    return u.el;
  });
  // the reply, gold, and somebody typing it
  const RB = { x: 150, y: 290, size: 250 };
  // (in a wrapper at the layer's origin, so the callers' y tweens stay relative)
  const replyW = k.layer(el, 0, 0);
  const reply = bubble(replyW, REPLY.join(" ").split(" "), {
    ...RB,
    gold: true,
    box: 140,
    fontSize: 25,
  });
  k.set(replyW, { opacity: 0, transformOrigin: `${RB.x + reply.c}px ${RB.y + reply.c}px` });
  const typing = k.icon(el, "chat-bubble", { ...RB, gold: true });
  typing.paths[0].setAttribute("visibility", "hidden");
  const u = RB.size / 24;
  const dots = [7, 12, 17].map((cx) =>
    k.el(
      "div",
      { class: "ag-dot", style: { left: `${cx * u - 7}px`, top: `${12 * u - 7}px` } },
      typing.el,
    ),
  );
  k.set(typing.el, { opacity: 0 });
  return {
    el,
    body: ph.paths[1],
    screen: out.el,
    msg: out.text,
    msgWords: out.spans,
    msgAsk: textFirst ? out.spans.slice(4) : out.spans.slice(0, 3),
    msgSoFar: textFirst ? out.spans.slice(0, 4) : out.spans.slice(3),
    contacts,
    reply: replyW,
    typing: typing.el,
    dots,
    G,
    // scene points: where a copy leaves for the friends, where the reply's words leave
    sender: { x: G.x + 150, y: G.y + 300 },
    friend: (i) => ({ x: G.x + 356 + 36, y: G.y + 22 + i * 92 + 40 }),
    replyAt: { x: G.x + RB.x + reply.c - 60, y: G.y + RB.y + reply.c - 24 },
    home: { x: G.x, y: G.y },
  };
}

// the right-hand side of the desk, shared by both videos; `textFirst` orders
// the message as the video's line 4 says it (see phone())
export function desk(scene, S, { textFirst = false } = {}) {
  style();
  const k = K();
  const note = notebook(scene, [[...WALK, "."], ROW2]);
  const pen = pencil(scene);
  const ph = phone(scene, S, PHONE, textFirst);
  // the rolled (or drawn) punctuation mark: a tile that waits, gold, while the
  // tool runs, then drops into its place after the reply
  const stop = k.el(
    // it lifts out of the model, over the mark it came from (an intended overlap)
    "div",
    {
      class: "ag-fly",
      "data-layout-allow-overlap": "",
      style: { fontSize: `${NOTE.size}px`, color: "var(--gold)" },
    },
    scene,
  );
  k.punctTile(stop, ".");
  stop.querySelectorAll("*").forEach((e) => e.setAttribute("data-layout-allow-overlap", ""));
  k.set(stop, { opacity: 0, transformOrigin: "50% 50%" });
  // park the pencil at the start of the first row
  const tip = (r, i, after = true) => {
    const p = note.pos(r, i);
    return { x: p.x + (after ? p.w : 0) + 2, y: p.y + p.h * 0.82 };
  };
  k.set(pen, tip(0, 0, false));
  return { note, pen, phone: ph, stop, tip };
}

// write word i of row r, and bring the pencil to its end
export function write(tl, d, r, i, t, { pen = true } = {}) {
  K().write(tl, d.note.lines[r].words[i], t, 0.25);
  if (pen) tl.to(d.pen, d.tip(r, i), t - 0.05, { dur: 0.3, ease: "out-cubic" });
}

// ". here comes the dog", word by word at the given times (line 0)
export function writeWalk(tl, d, times) {
  times.forEach((t, i) => write(tl, d, 0, i, t));
}

// a word flying from a point (scene coordinates) to its place on the paper,
// where the pencil word takes over
function flyWord(tl, scene, d, r, i, from, t, dur = 0.6) {
  const k = K();
  const to = d.note.pos(r, i);
  const clone = k.el(
    "div",
    {
      class: "pencil ag-fly",
      text: d.note.lines[r].words[i].textContent,
      style: { fontSize: `${NOTE.size}px` },
    },
    scene,
  );
  k.set(clone, { opacity: 0 });
  k.raise(tl, clone, t);
  tl.set(clone, { x: from.x, y: from.y, opacity: 1 }, t);
  tl.to(clone, { x: to.x, y: to.y }, t, { dur, ease: "in-out-cubic" });
  tl.to(clone, { opacity: 0 }, t + dur - 0.06, { dur: 0.1 });
  tl.set(d.note.lines[r].words[i], { opacity: 1, y: 0 }, t + dur - 0.08);
}

// the punctuation tile lifts out of the model at `from` (its centre, scene
// coordinates) at t0, and waits, gold, just after "dog" from t1: the pencil
// stops (line 3)
export function pending(tl, d, from, t0, t1) {
  const k = K();
  const stop = d.stop;
  // over whatever the model drew after desk() (the strip, the focus row)
  k.raise(tl, stop, t0);
  const w = stop.offsetWidth,
    h = stop.offsetHeight;
  tl.set(stop, { x: from.x - w / 2, y: from.y - h / 2, scale: 1.3 }, t0);
  tl.to(stop, { opacity: 1, scale: 1.6 }, t0, { dur: 0.35, ease: "out-cubic" });
  const slot = d.note.pos(0, WALK.length);
  tl.to(stop, { x: slot.x + (slot.w - w) / 2, y: slot.y + (slot.h - h) / 2 - 22, scale: 1.1 }, t1, {
    dur: 0.7,
    ease: "in-out-cubic",
  });
  // the pencil lifts off the paper: generation has paused
  tl.to(d.pen, { y: "-=26" }, t1 + 0.4, { dur: 0.4, ease: "out-cubic" });
}

// the phone slides in over the model's side of the desk (end of line 3)
export function phoneIn(tl, d, t) {
  K().raise(tl, d.phone.el, t);
  tl.to(d.phone.el, { x: d.phone.home.x }, t, { dur: 0.8, ease: "out-cubic" });
}

// ------------------------------------------------------------------ line 4
// "The tool is a text message": the message types in as its parts are named
// ("What comes next?" and the sentence so far, in desk()'s order), a copy goes
// to three friends, a beat of nothing, then one reply. `soFar` is the T.word
// arguments of the word that names the sentence so far.
export function toolCall(tl, T, d, L, { soFar = ["sentence"] } = {}) {
  const p = d.phone;
  // "a text message": the message bubble, words typing in as they're said
  tl.to(p.screen, { opacity: 1 }, T.word(L, "text"), { dur: 0.35 });
  const q = [T.word(L, "What"), T.word(L, "comes"), T.word(L, "next")];
  q.forEach((t, i) => tl.to(p.msgAsk[i], { opacity: 1 }, t, { dur: 0.15 }));
  // the sentence so far, copied off the paper as it's named
  const tSoFar = T.word(L, ...soFar);
  tl.to(d.note.lines[0].words.slice(1, WALK.length), { color: "#9a6a0b" }, tSoFar - 0.1, {
    dur: 0.25,
  });
  tl.to(d.note.lines[0].words.slice(1, WALK.length), { color: "var(--pencil)" }, tSoFar + 1.4, {
    dur: 0.4,
  });
  p.msgSoFar.forEach((s, i) => tl.to(s, { opacity: 1 }, tSoFar + 0.1 + i * 0.12, { dur: 0.15 }));
  // three friends; a copy of the message flies from the phone to each
  const tThree = T.word(L, "three");
  const k = K();
  p.contacts.forEach((c, i) => {
    tl.to(c, { opacity: 1 }, tThree + i * 0.12, { dur: 0.25 });
    const dot = k.el(
      "div",
      {
        class: "ag-fly",
        style: { width: "18px", height: "18px", borderRadius: "50%", background: "var(--gold)" },
      },
      d.note.el.parentNode,
    );
    k.set(dot, { opacity: 0 });
    const t = T.word(L, "friends") + i * 0.18,
      f = p.friend(i);
    k.raise(tl, dot, t);
    tl.set(dot, { x: p.sender.x - 9, y: p.sender.y - 9, opacity: 1 }, t);
    tl.to(dot, { x: f.x - 9, y: f.y - 9 }, t, { dur: 0.45, ease: "in-quad" });
    tl.to(dot, { opacity: 0 }, t + 0.4, { dur: 0.12 });
  });
  // a beat of nothing, then one reply
  const tReply = T.end(L) + 0.4;
  tl.fromTo(p.reply, { opacity: 0, y: 16 }, { opacity: 1, y: 0 }, tReply, {
    dur: 0.35,
    ease: "out-cubic",
  });
  return tReply;
}

// ------------------------------------------------------------------ line 5
// "The first reply back is your tool result. Write the whole thing down, then
// the full stop you rolled. Then carry on, from the full stop." The reply's
// words fly onto the paper, then the waiting tile drops in after them.
// `rolled` is the line's word for it ("rolled." or "drew.").
export function splice(tl, T, d, L, rolled) {
  const p = d.phone;
  const scene = d.note.el.parentNode;
  tl.to(p.reply, { scale: 1.06 }, T.word(L, "reply"), { dur: 0.25, yoyo: true, ease: "out-cubic" });
  const tWrite = T.word(L, "Write");
  const from = p.replyAt;
  R2.reply.forEach((i, n) => flyWord(tl, scene, d, 1, i, from, tWrite + n * 0.2, 0.6));
  tl.to(d.pen, d.tip(1, R2.reply.at(-1)), tWrite + 0.9, { dur: 0.4, ease: "out-cubic" });
  // then the waiting tile, into its place after the reply
  const tStop = T.word(L, "full") - 0.1;
  const slot = d.note.pos(1, R2.stop);
  const w = d.stop.offsetWidth,
    h = d.stop.offsetHeight;
  K().raise(tl, d.stop, tStop);
  tl.to(d.stop, { x: slot.x + (slot.w - w) / 2, y: slot.y + (slot.h - h) / 2, scale: 1 }, tStop, {
    dur: 0.7,
    ease: "in-out-cubic",
  });
  tl.to(d.stop, { color: "var(--pencil)" }, tStop + 0.5, { dur: 0.25 });
  tl.set(d.note.lines[1].words[R2.stop], { opacity: 1 }, tStop + 0.72);
  tl.set(d.stop, { opacity: 0 }, tStop + 0.74);
  tl.to(d.pen, d.tip(1, R2.stop), tStop + 0.6, { dur: 0.3, ease: "out-cubic" });
  // "carry on, from the full stop": the tile lights
  const ring = K().ring(scene, { w: 100, h: 100 });
  const box = d.note.pos(1, R2.stop);
  tl.set(
    ring.el,
    { x: box.x - 8, y: box.y - 8, scaleX: (box.w + 16) / 100, scaleY: (box.h + 16) / 100 },
    0,
  );
  const tFrom = T.word(L, "from");
  tl.to(ring.el, { opacity: 1 }, tFrom, { dur: 0.25 });
  tl.to(ring.el, { opacity: 0 }, T.end(L) + 0.6, { dur: 0.3 });
  return { tFrom, ring };
}

// the word the model gives after the full stop ("it")
export const writeAfterStop = (tl, d, t) => write(tl, d, 1, R2.it, t);

// ring a word (or a run of words) on the paper from t0 to t1
export function ringWords(tl, d, r, a, b, t0, t1) {
  const k = K();
  const A = d.note.pos(r, a),
    B = d.note.pos(r, b);
  const ring = k.ring(d.note.el.parentNode, { w: 100, h: 100 });
  const pad = 8;
  tl.set(
    ring.el,
    {
      x: A.x - pad,
      y: A.y - pad,
      scaleX: (B.x + B.w - A.x + 2 * pad) / 100,
      scaleY: (A.h + 2 * pad) / 100,
    },
    0,
  );
  tl.to(ring.el, { opacity: 1 }, t0, { dur: 0.25 });
  tl.to(ring.el, { opacity: 0 }, t1, { dur: 0.3 });
  return ring;
}

// ------------------------------------------------------------------ line 7
// "Replies take time. If nothing's back by your next punctuation mark, leave
// a gap and fill it in later." The same call replayed slow: the reply isn't
// back, so the paper holds a bracketed gap and the pencil carries on; the
// reply lands later and fills the gap.
export function backfill(tl, T, d, L) {
  const p = d.phone;
  const words = d.note.lines[1].words;
  const t0 = T.start(L);
  // replay the call: the reply leaves the paper and the phone
  tl.to(
    R2.reply.map((i) => words[i]),
    { opacity: 0 },
    t0,
    { dur: 0.35 },
  );
  tl.to(p.reply, { opacity: 0 }, t0, { dur: 0.3 });
  // somebody is typing
  const tTime = T.word(L, "time");
  tl.to(p.typing, { opacity: 1 }, tTime - 0.2, { dur: 0.25 });
  const tFill = T.word(L, "fill");
  for (let t = tTime, n = 0; t < tFill; t += 0.2, n++) {
    const dot = p.dots[n % 3];
    tl.to(dot, { y: -6 }, t, { dur: 0.1, ease: "out-quad" });
    tl.to(dot, { y: 0 }, t + 0.1, { dur: 0.1, ease: "in-quad" });
  }
  // Replay the delayed case: hide the old continuation, then reserve the
  // reply's place BEFORE writing the punctuation and continuing from its row.
  tl.set([words[R2.stop], words[R2.it], words[R2.watches], words[R2.stop2]], { opacity: 0 }, t0);
  const tGap = T.word(L, "gap");
  const k = K();
  k.write(tl, words[R2.open], tGap, 0.2);
  k.write(tl, words[R2.close], tGap + 0.2, 0.2);
  write(tl, d, 1, R2.stop, T.word(L, "Write"));
  write(tl, d, 1, R2.it, T.word(L, "going"));
  write(tl, d, 1, R2.watches, T.word(L, "row"));
  const gap = ringWords(tl, d, 1, R2.open, R2.close, tGap, T.end(L) + 0.9);
  // the reply lands, and fills the gap
  tl.to(p.typing, { opacity: 0 }, tFill - 0.1, { dur: 0.15 });
  tl.fromTo(p.reply, { opacity: 0, y: 16 }, { opacity: 1, y: 0 }, tFill, {
    dur: 0.3,
    ease: "out-cubic",
    immediate: false,
  });
  const from = p.replyAt;
  const scene = d.note.el.parentNode;
  R2.reply.forEach((i, n) => flyWord(tl, scene, d, 1, i, from, tFill + 0.25 + n * 0.14, 0.55));
  return gap;
}

// ------------------------------------------------------------------ the loop
// Six stations on an ellipse, joined by gold arcs with arrowheads, drawn on
// in one stroke; a flat person at the centre whose hand reaches every
// station. labels[0] is the model's own step ("roll" or "draw").
export function harnessLoop(parent, { x, y, w, h, labels }) {
  const k = K();
  const g = k.layer(parent, x, y);
  const s = k.svg(
    "svg",
    { width: w, height: h, viewBox: `0 0 ${w} ${h}`, style: "overflow: visible" },
    g,
  );
  const cx = w / 2,
    cy = h / 2,
    rx = w / 2 - 210,
    ry = h / 2 - 70;
  const n = labels.length;
  const at = (th) => ({ x: cx + rx * Math.cos(th), y: cy + ry * Math.sin(th) });
  const th = (i) => -Math.PI / 2 + (i / n) * Math.PI * 2;
  const GAP = 0.13; // radians kept clear around each station
  const arcs = [],
    heads = [];
  for (let i = 0; i < n; i++) {
    const a = th(i) + GAP,
      b = th(i + 1) - GAP - 0.04;
    const p0 = at(a),
      p1 = at(b);
    const path = k.svg(
      "path",
      {
        d: `M ${p0.x} ${p0.y} A ${rx} ${ry} 0 0 1 ${p1.x} ${p1.y}`,
        class: "line gold",
      },
      s,
    );
    const L = path.getTotalLength() + 2;
    path.style.strokeDasharray = `${L}`;
    path.style.strokeDashoffset = `${L}`;
    // hidden until drawn: a round cap shows even on a fully offset dash
    k.set(path, { opacity: 0 });
    arcs.push(path);
    // the arrowhead, along the ellipse's tangent at the arc's end
    const tx = -rx * Math.sin(b),
      ty = ry * Math.cos(b),
      tn = Math.hypot(tx, ty);
    const ux = tx / tn,
      uy = ty / tn,
      S2 = 16;
    const tip = { x: p1.x + ux * 10, y: p1.y + uy * 10 };
    // an open arrowhead in line
    const head = k.svg(
      "path",
      {
        d: `M ${tip.x - ux * S2 - uy * S2 * 0.6} ${tip.y - uy * S2 + ux * S2 * 0.6} L ${tip.x} ${tip.y} L ${tip.x - ux * S2 + uy * S2 * 0.6} ${tip.y - uy * S2 - ux * S2 * 0.6}`,
        class: "line gold",
      },
      s,
    );
    k.set(head, { opacity: 0 });
    heads.push(head);
  }
  const stations = labels.map((lab, i) => {
    const p = at(th(i));
    const dot = k.svg("circle", { cx: p.x, cy: p.y, r: 10, class: "gold-fill" }, s);
    const c = Math.cos(th(i)),
      sn = Math.sin(th(i));
    const anchor = c > 0.3 ? "start" : c < -0.3 ? "end" : "middle";
    const text = k.svg(
      "text",
      {
        x: p.x + c * 34,
        y: p.y + sn * 34 + (sn > 0.3 ? 30 : sn < -0.3 ? -8 : 12),
        "text-anchor": anchor,
        "font-size": 36,
        class: "ui",
        fill: "var(--text)",
        text: lab,
      },
      s,
    );
    k.set([dot, text], { opacity: 0 });
    return { dot, text, x: p.x, y: p.y };
  });
  // the person: iconoir's `user`, in line, drawn here as two paths so the
  // head can light gold on its own ("You were the harness"). The outer group
  // takes the tweens; the inner one holds the icon's 24-unit placement.
  const PS = 200;
  const person = k.svg("g", { style: `transform-origin: ${cx}px ${cy}px` }, s);
  const icon = k.svg(
    "g",
    { transform: `translate(${cx - PS / 2} ${cy - PS / 2 + 10}) scale(${PS / 24})` },
    person,
  );
  const body = k.svg("path", { class: "line", d: "M5 20v-1a7 7 0 0 1 7-7a7 7 0 0 1 7 7v1" }, icon);
  const HEAD = "M12 12a4 4 0 1 0 0-8a4 4 0 0 0 0 8";
  const head = k.svg("path", { class: "line", d: HEAD }, icon);
  const goldHead = k.svg("path", { class: "line gold", d: HEAD }, icon);
  k.set(goldHead, { opacity: 0 });
  k.set(person, { opacity: 0 });
  const hands = stations.map((st) => {
    const dx = st.x - cx,
      dy = st.y - (cy + 10),
      dn = Math.hypot(dx, dy);
    const a = { x: cx + (dx / dn) * 90, y: cy + 10 + (dy / dn) * 90 },
      b = { x: st.x - (dx / dn) * 28, y: st.y - (dy / dn) * 28 };
    const line = k.svg(
      "line",
      {
        x1: a.x,
        y1: a.y,
        x2: b.x,
        y2: b.y,
        class: "line gold",
        "stroke-dasharray": "1 10",
      },
      s,
    );
    k.set(line, { opacity: 0 });
    return line;
  });
  s.insertBefore(person, s.firstChild);
  hands.forEach((l) => s.insertBefore(l, s.firstChild));
  return { el: g, svg: s, arcs, heads, stations, person, body, head, goldHead, hands, cx, cy };
}

// draw the loop on in one stroke from t over dur, each station and label
// arriving as the stroke reaches it; everything rests half-lit
export function drawLoop(tl, loop, t, dur) {
  const n = loop.arcs.length,
    step = dur / n;
  loop.stations.forEach((st, i) =>
    tl.to([st.dot, st.text], { opacity: 0.55 }, t + i * step, { dur: 0.25 }),
  );
  loop.arcs.forEach((a, i) => {
    tl.set(a, { opacity: 1 }, t + i * step + 0.05);
    tl.to(a, { strokeDashoffset: 0 }, t + i * step + 0.05, { dur: step * 0.9, ease: "linear" });
    tl.to(a, { opacity: 0.5 }, t + dur + 0.2, { dur: 0.4 });
    tl.to(loop.heads[i], { opacity: 0.5 }, t + (i + 1) * step - 0.05, { dur: 0.15 });
  });
}

// light station i and the arrow out of it, from t (and hold)
export function lightStation(tl, loop, i, t) {
  tl.to(
    [loop.stations[i].dot, loop.stations[i].text, loop.arcs[i], loop.heads[i]],
    { opacity: 1 },
    t,
    { dur: 0.25 },
  );
}
export function dimStations(tl, loop, t) {
  loop.stations.forEach((st, i) =>
    tl.to([st.dot, st.text, loop.arcs[i], loop.heads[i]], { opacity: 0.5 }, t, { dur: 0.4 }),
  );
}

// ------------------------------------------------------------------ lines 8, 9
// The person performs the harness's jobs. Software can replace that work;
// a larger model can also use a returned result in its next choice.
export function harness(tl, T, loop, L, verb) {
  const tAsk = T.word(L, verb);
  lightStation(tl, loop, 0, tAsk);
  lightStation(tl, loop, 1, T.word(L, "stop"));
  const tYou = T.word(L, "You");
  tl.to(loop.person, { opacity: 1 }, tYou, { dur: 0.4 });
  const reach = (i, t) => {
    lightStation(tl, loop, i, t);
    tl.to(loop.hands[i], { opacity: 1 }, t, { dur: 0.3 });
  };
  reach(2, T.word(L, "paused"));
  reach(3, T.word(L, "sent"));
  reach(4, T.word(L, "added"));
  reach(5, T.word(L, "carrying"));
  tl.to(loop.goldHead, { opacity: 1 }, T.word(L, "harness"), { dur: 0.3 });
  return tAsk;
}

export function takeOut(tl, T, loop, L, tEnd) {
  const k = K();
  const tSoftware = T.word(L, "Software");
  const panel = k.svg("g", {}, loop.svg);
  k.svg(
    "rect",
    { x: loop.cx - 130, y: loop.cy - 55, width: 260, height: 110, class: "line" },
    panel,
  );
  k.svg(
    "text",
    {
      x: loop.cx,
      y: loop.cy + 12,
      "text-anchor": "middle",
      "font-size": 38,
      class: "ui",
      fill: "var(--text)",
      text: "software",
    },
    panel,
  );
  k.set(panel, { opacity: 0 });
  tl.to(loop.person, { opacity: 0 }, tSoftware, { dur: 0.4 });
  tl.to(panel, { opacity: 1 }, tSoftware + 0.25, { dur: 0.4 });
  // Keep the connections: removing a person does not remove the harness.
  dimStations(tl, loop, tSoftware);
  const reply = loop.stations[4],
    choice = loop.stations[0];
  const feedback = k.svg("g", {}, loop.svg);
  k.svg(
    "path",
    {
      d: `M${reply.x - 15} ${reply.y} Q20 ${reply.y} 20 ${choice.y + 30} L${choice.x - 30} ${choice.y + 30} m-14 -8 l14 8 l-14 8`,
      class: "line gold",
    },
    feedback,
  );
  k.svg(
    "text",
    {
      x: 36,
      y: loop.cy - 65,
      "font-size": 26,
      class: "ui",
      fill: "var(--gold-2)",
      text: "larger model",
    },
    feedback,
  );
  k.set(feedback, { opacity: 0 });
  tl.to(feedback, { opacity: 1 }, T.word(L, "reply"), { dur: 0.5 });
  lightStation(tl, loop, 4, T.word(L, "reply"));
  lightStation(tl, loop, 0, T.word(L, "next"));
  tl.to(feedback, { opacity: 0.25 }, T.word(L, "paper"), { dur: 0.4 });
  lightStation(tl, loop, 1, T.word(L, "punctuation"));
}

// an opacity-only arrival (K.appear also tweens scale to 1, which would undo
// a layer's build-time scale: the grid's, the pencil's)
export const fadeIn = (tl, els, t, { dur = 0.5, stagger = 0 } = {}) =>
  tl.fromTo(els, { opacity: 0 }, { opacity: 1 }, t, { dur, stagger, ease: "out-cubic" });
