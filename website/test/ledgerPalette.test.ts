import { describe, expect, it } from "vitest";
import {
  columnsFor,
  isPale,
  KNOWN_COLOURS,
  knownColour,
  LEDGER_PALETTE,
  LEDGER_PRESETS,
  MAX_COLOURS,
  MIN_COLOURS,
  paletteProblem,
  resizePalette,
} from "../src/lib/ledger";

const counts = Array.from({ length: MAX_COLOURS - MIN_COLOURS + 1 }, (_, i) => MIN_COLOURS + i);

describe("columnsFor", () => {
  it("keeps the usual four boxes wherever four divides the colours", () => {
    expect([4, 8, 12].map(columnsFor)).toEqual([4, 4, 4]);
  });

  it("puts every colour on the sheet, except one of eleven", () => {
    const unused = counts.filter((n) => n % columnsFor(n) !== 0);
    expect(unused).toEqual([11]);
    expect(11 % columnsFor(11)).toBe(1);
  });
});

describe("resizePalette", () => {
  it("keeps the colours already chosen and tops up with ones not in use", () => {
    const mine = [
      { name: "Blue", hex: "#123456" },
      { name: "plum", hex: "#8e4585" },
    ];
    const grown = resizePalette(mine, 4);
    expect(grown.slice(0, 2)).toEqual(mine);
    expect(grown.slice(2).map((c) => c.name)).toEqual(["red", "green"]);
    expect(resizePalette(grown, 2)).toEqual(mine);
  });

  it("can always reach the most colours without repeating a name", () => {
    const grown = resizePalette(KNOWN_COLOURS.slice(-3), MAX_COLOURS);
    expect(grown).toHaveLength(MAX_COLOURS);
    expect(paletteProblem(grown)).toBeNull();
  });
});

describe("knownColour", () => {
  it("finds a colour whatever its case and spacing", () => {
    expect(knownColour(" White ")?.hex).toBe("#ffffff");
    expect(knownColour("plum")).toBeUndefined();
  });
});

describe("paletteProblem", () => {
  it("accepts the default palette", () => {
    expect(paletteProblem(LEDGER_PALETTE)).toBeNull();
  });

  it("asks for a name when one is missing or used twice", () => {
    const red = { name: "red", hex: "#ff0000" };
    expect(paletteProblem([red, { name: " ", hex: "#00ff00" }])).toMatch(/name/);
    expect(paletteProblem([red, { name: "Red ", hex: "#00ff00" }])).toMatch(/"Red"/);
  });
});

describe("LEDGER_PRESETS", () => {
  it.each(LEDGER_PRESETS)("$label prints every one of its colours", ({ palette }) => {
    expect(paletteProblem(palette)).toBeNull();
    expect(palette.length % columnsFor(palette.length)).toBe(0);
    expect(palette.filter((c) => isPale(c.hex))).toEqual([]);
  });
});
