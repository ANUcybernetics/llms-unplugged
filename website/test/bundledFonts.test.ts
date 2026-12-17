import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// The subset faces src/lib/typstCompiler.ts gives the in-browser compiler, as
// made by scripts/subset-booklet-fonts.py. This guards against one going
// missing, empty or accidentally un-subset (the full Noto CJK faces are ~20 MB
// each). They must stay uncompressed OTF, since Typst ignores woff2, so it also
// checks the CFF signature.
const FONTS = [
  // Serif carries more glyph detail than sans, so it is the larger CJK face.
  { name: "NotoSerifCJKsc-Regular-subset.otf", minKB: 1600, maxKB: 2800 },
  { name: "NotoSansCJKsc-Regular-subset.otf", minKB: 1100, maxKB: 2100 },
  // Latin faces are subset to Latin + punctuation, so a few tens of KB each.
  { name: "LibertinusSans-Regular-subset.otf", minKB: 20, maxKB: 120 },
  { name: "LibertinusSans-Bold-subset.otf", minKB: 20, maxKB: 120 },
  { name: "MonaspaceArgon-Regular-subset.otf", minKB: 15, maxKB: 120 },
];

const FONT_DIR = join(process.cwd(), "src/assets/fonts");

// CFF-flavoured OpenType files start with the ASCII tag "OTTO" (0x4F54544F). A
// woff2 (signature "wOF2") slipping back in would not be parsed by Typst.
const OTTO_SIGNATURE = "OTTO";

describe("bundled booklet font subsets", () => {
  for (const font of FONTS) {
    describe(font.name, () => {
      const data = readFileSync(join(FONT_DIR, font.name));

      it("is an uncompressed CFF OpenType file", () => {
        expect(data.subarray(0, 4).toString("latin1")).toBe(OTTO_SIGNATURE);
      });

      it("is subset to a sane size (neither empty nor the full font)", () => {
        const sizeKB = data.byteLength / 1024;
        expect(sizeKB).toBeGreaterThan(font.minKB);
        expect(sizeKB).toBeLessThan(font.maxKB);
      });
    });
  }
});
