// The ledger activity's shapes, for the deck widgets that draw a printed
// sheet, its cup of counters and the shared bucket. Mirrors cli/src/ledger.rs:
// the printed sheet is the ground truth, so a widget colours a strip the way
// ledger.typ does --- by column, cycling through a flat palette a row at a
// time --- and takes its colours from the same list the CLI writes into
// ledger.json. LEDGER_PALETTE below is the CLI's default palette, checked
// against cli/ledger-palette.json by test/ledgerPaletteSync.test.ts; a set
// printed for a room with fewer colours passes its own list to the widgets.

export interface Follower {
  text: string;
  count: number;
}

export interface LedgerEntry {
  prefix: string;
  followers: Follower[];
}

/** One counter colour: the name the room calls it and the value it prints in. */
export interface PaletteEntry {
  name: string;
  hex: string;
}

/** The CLI's default palette (cli/ledger-palette.json). */
export const LEDGER_PALETTE: readonly PaletteEntry[] = [
  { name: "red", hex: "#e50002" },
  { name: "blue", hex: "#0043df" },
  { name: "green", hex: "#129f01" },
  { name: "yellow", hex: "#eab308" },
  { name: "pink", hex: "#f5519f" },
  { name: "purple", hex: "#7d1e9c" },
  { name: "black", hex: "#000000" },
  { name: "orange", hex: "#fb923c" },
  { name: "brown", hex: "#653700" },
  { name: "grey", hex: "#868a86" },
  { name: "teal", hex: "#0891b2" },
  { name: "lime", hex: "#84cc16" },
];

export const LEDGER_COLUMNS = 4;

/**
 * Colour names the generator can fill in a value for: the default palette,
 * then other colours counters are commonly sold in.
 */
export const KNOWN_COLOURS: readonly PaletteEntry[] = [
  ...LEDGER_PALETTE,
  { name: "white", hex: "#ffffff" },
  { name: "light blue", hex: "#7cc4f5" },
  { name: "light green", hex: "#90d98c" },
  { name: "turquoise", hex: "#2ec4b6" },
  { name: "gold", hex: "#c99a2e" },
  { name: "silver", hex: "#b8bcc2" },
];

export interface LedgerPreset {
  id: string;
  label: string;
  palette: readonly PaletteEntry[];
}

/**
 * Counters a room is likely to have, for the generator to start from. The
 * lollies' values are by eye: near enough to match one to its strip, and the
 * yellows dark enough to print as a colour rather than as pale (see isPale).
 */
export const LEDGER_PRESETS: readonly LedgerPreset[] = [
  { id: "four", label: "Four colours", palette: LEDGER_PALETTE.slice(0, 4) },
  { id: "twelve", label: "Twelve colours", palette: LEDGER_PALETTE },
  {
    id: "skittles",
    label: "Skittles",
    palette: [
      { name: "red", hex: "#c0043f" },
      { name: "orange", hex: "#e9620c" },
      { name: "yellow", hex: "#edc01c" },
      { name: "green", hex: "#3f9b16" },
      { name: "purple", hex: "#5b1f69" },
    ],
  },
  {
    id: "mms",
    label: "M&M's",
    palette: [
      { name: "red", hex: "#b11224" },
      { name: "orange", hex: "#f26f22" },
      { name: "yellow", hex: "#f3cb0f" },
      { name: "green", hex: "#31ac55" },
      { name: "blue", hex: "#2f9fd7" },
      { name: "brown", hex: "#603a34" },
    ],
  },
];

/** How many counter colours the generator takes. */
export const MIN_COLOURS = 3;
export const MAX_COLOURS = LEDGER_PALETTE.length;

/** Any wider than this and there is no room on the sheet to write a word. */
const MAX_COLUMNS = 7;

/**
 * Boxes across a row for a room with `colours` counter colours: the count
 * that puts the most of them to use, since the colours past the last whole
 * row never reach a strip, and of those the nearest to the usual four.
 */
export function columnsFor(colours: number): number {
  const used = (columns: number) => Math.floor(colours / columns) * columns;
  const widths = Array.from({ length: MAX_COLUMNS - MIN_COLOURS + 1 }, (_, i) => MIN_COLOURS + i);
  return widths.reduce((best, columns) => {
    const gain = used(columns) - used(best);
    const nearer = Math.abs(columns - LEDGER_COLUMNS) < Math.abs(best - LEDGER_COLUMNS);
    return gain > 0 || (gain === 0 && nearer) ? columns : best;
  });
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The known colour of that name, however it is capitalised. */
export function knownColour(name: string): PaletteEntry | undefined {
  return KNOWN_COLOURS.find((c) => sameName(c.name, name));
}

/** The palette cut back or topped up to `count`, from known colours not yet in it. */
export function resizePalette(palette: readonly PaletteEntry[], count: number): PaletteEntry[] {
  const kept = palette.slice(0, count);
  const spare = KNOWN_COLOURS.filter((c) => !kept.some((k) => sameName(k.name, c.name)));
  return [...kept, ...spare.slice(0, count - kept.length)].map((c) => ({ ...c }));
}

/**
 * A warning for a set where some word has more followers than the room has
 * colours, so that one drawn counter could mean two different words; null if
 * every word is safe. The CLI prints the same warning (tall_entries in
 * cli/src/ledger.rs).
 */
export function repeatedColoursWarning(
  entries: readonly { prefix: readonly string[]; followers: readonly unknown[] }[],
  colours: number,
): string | null {
  const tall = entries
    .filter((e) => e.followers.length > colours)
    .toSorted((a, b) => b.followers.length - a.followers.length);
  if (tall.length === 0) return null;
  const named = tall
    .slice(0, 3)
    .map((e) => `"${e.prefix.join(" ")}" (${e.followers.length})`)
    .join(", ");
  const more = tall.length > 3 ? ` and ${tall.length - 3} more` : "";
  return (
    `Some rows have more next words than your ${colours} colours, so a colour stands for ` +
    `more than one word on them: ${named}${more}. Use a shorter text or more colours to avoid it.`
  );
}

/** Why a palette can't be printed, in words for whoever typed it; null if it can. */
export function paletteProblem(palette: readonly PaletteEntry[]): string | null {
  if (palette.some((c) => c.name.trim() === "")) {
    return "Give every counter colour a name: it's printed on the sheets and the counters.";
  }
  const twice = palette.find((c, i) => palette.slice(0, i).some((p) => sameName(p.name, c.name)));
  if (twice) {
    return `Two counter colours are called "${twice.name.trim()}". Each needs its own name.`;
  }
  return null;
}

/**
 * Whole palettes of `columns` colours the list holds: the rows cycle through
 * it a palette at a time, so a prefix can run this many rows before its
 * strips repeat a colour.
 */
export function paletteCycles(
  palette: readonly PaletteEntry[] = LEDGER_PALETTE,
  columns = LEDGER_COLUMNS,
): number {
  return Math.max(1, Math.floor(palette.length / columns));
}

/**
 * The colours of physical row `row` of a sheet (0-based). Pass the room's
 * palette to show the sheet it has: eight colours cycle two rows, the default
 * twelve cycle three.
 */
export function paletteFor(
  row: number,
  columns = LEDGER_COLUMNS,
  palette: readonly PaletteEntry[] = LEDGER_PALETTE,
): readonly PaletteEntry[] {
  const k = row % paletteCycles(palette, columns);
  return palette.slice(k * columns, (k + 1) * columns);
}

/** A palette colour by name, for a widget whose data names one (a group's balls). */
export function colourNamed(
  name: string,
  palette: readonly PaletteEntry[] = LEDGER_PALETTE,
): PaletteEntry {
  return palette.find((c) => c.name === name) ?? { name, hex: "#888888" };
}

/**
 * A colour's OKLab lightness (0-1), the one property the sheet reads off a
 * colour: ledger-common.typ gives anything above 0.9 --- white, and anything
 * near it --- a dashed outline instead of a tint and a solid rule, since a
 * white rule on paper is nothing.
 */
export function lightness(hex: string): number {
  const digits =
    hex.length === 4
      ? hex
          .slice(1)
          .split("")
          .map((c) => c + c)
          .join("")
      : hex.slice(1, 7);
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(digits.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.629978687 * b);
  return 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
}

export function isPale(hex: string): boolean {
  return lightness(hex) > 0.9;
}

/** Physical rows an entry takes: one per `columns` followers, at least one. */
export function physicalRows(entry: LedgerEntry, columns = LEDGER_COLUMNS): number {
  return Math.max(1, Math.ceil(entry.followers.length / columns));
}

/**
 * The follower cells of an entry laid out row by row, each with the colour
 * its strip prints in. `firstRow` is the physical row the entry starts on,
 * which decides which of the palette's rows its first row takes.
 */
export interface Cell {
  index: number;
  follower: Follower | null;
  colour: PaletteEntry;
  row: number;
  column: number;
}

export function layoutCells(
  entry: LedgerEntry,
  columns = LEDGER_COLUMNS,
  firstRow = 0,
  palette: readonly PaletteEntry[] = LEDGER_PALETTE,
): Cell[][] {
  const rows: Cell[][] = [];
  for (let r = 0; r < physicalRows(entry, columns); r++) {
    rows.push(
      paletteFor(firstRow + r, columns, palette).map((colour, c) => {
        const index = r * columns + c;
        return { index, follower: entry.followers[index] ?? null, colour, row: r, column: c };
      }),
    );
  }
  return rows;
}

/**
 * Count a token stream into entries the way the CLI does: one per prefix in
 * first-appearance order of its followers, prefixes in the order they first
 * appear (the CLI sorts them alphabetically for the deal; a widget showing
 * one row does not care). `upTo` counts only the first `upTo` pairs, so a
 * training walkthrough can show the marks as they accumulate.
 */
export function entriesFromTokens(tokens: string[], upTo = Infinity): LedgerEntry[] {
  const entries: LedgerEntry[] = [];
  const byPrefix = new Map<string, LedgerEntry>();
  const pairs = Math.min(upTo, Math.max(0, tokens.length - 1));
  for (let i = 0; i < pairs; i++) {
    const prefix = tokens[i];
    const next = tokens[i + 1];
    let entry = byPrefix.get(prefix);
    if (!entry) {
      entry = { prefix, followers: [] };
      byPrefix.set(prefix, entry);
      entries.push(entry);
    }
    const follower = entry.followers.find((f) => f.text === next);
    if (follower) follower.count += 1;
    else entry.followers.push({ text: next, count: 1 });
  }
  return entries;
}

/** The cup for an entry: one counter per tally mark, in its strip's colour. */
export interface Counter {
  colour: PaletteEntry;
  follower: Follower;
  index: number;
}

export function cupFor(
  entry: LedgerEntry,
  columns = LEDGER_COLUMNS,
  firstRow = 0,
  palette: readonly PaletteEntry[] = LEDGER_PALETTE,
): Counter[] {
  const counters: Counter[] = [];
  for (const row of layoutCells(entry, columns, firstRow, palette)) {
    for (const cell of row) {
      if (!cell.follower) continue;
      for (let k = 0; k < cell.follower.count; k++) {
        counters.push({ colour: cell.colour, follower: cell.follower, index: cell.index });
      }
    }
  }
  return counters;
}

/** Split a space-separated, already-tokenised string into tokens. */
export function splitTokens(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean);
}
