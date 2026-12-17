// End-to-end check of the /tools/ page's PDFs: the text-processing wasm builds
// each document's JSON, and the compiler the browser runs sets it with the
// CLI's templates and the page's fonts. A template that imports a file the page
// doesn't load, or reads a field the wasm never writes, fails here and not on
// the live page.
import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import initTypst, { Compiler, typst_version } from "../src/typst-pkg/typst_wasm";
import initText, {
  process_text_for_booklet,
  process_text_for_cutouts,
  process_text_for_ledger,
} from "../src/wasm-pkg/llms_unplugged";
import { addTemplates, CJK_FONT_URLS, FONT_URLS } from "../src/lib/typstCompiler";
import { columnsFor, LEDGER_PALETTE, resizePalette } from "../src/lib/ledger";

const read = (path: string) => readFileSync(resolve(process.cwd(), path));

// Long enough that a prefix runs past one row of four, so the sheets exercise
// the continuation rows and the palette cycling.
const TEXT = [
  "the cat sat on the mat and the cat ate the rat then the cat sat again",
  "while the dog watched the cat and the rat ran past the mat .",
].join(" ");

const ledgerJson = (n: number, colours: number, sheets?: number) =>
  process_text_for_ledger(
    TEXT,
    "A Ledger",
    "A Tester",
    n,
    JSON.stringify(resizePalette(LEDGER_PALETTE, colours)),
    columnsFor(colours),
    sheets,
  );

let compiler: Compiler;

beforeAll(async () => {
  await initText({ module_or_path: read("src/wasm-pkg/llms_unplugged_bg.wasm") });
  await initTypst({ module_or_path: read("src/typst-pkg/typst_wasm_bg.wasm") });
  compiler = new Compiler();
  addTemplates(compiler);
  for (const url of [...FONT_URLS, ...CJK_FONT_URLS]) compiler.add_font(read(`.${url}`));
}, 60_000);

/** The PDF `template` makes from `json`, as text enough to find names in. */
function pdf(template: string, json: string, inputs: Record<string, string> = {}): string {
  compiler.add_file("/model.json", new TextEncoder().encode(json));
  const bytes = compiler.pdf(template, { json_path: "/model.json", ...inputs });
  return Buffer.from(bytes).toString("latin1");
}

describe("the in-browser Typst compiler", () => {
  it("is the Typst that mise installs for the CLI", () => {
    const pinned = /^typst = "([^"]+)"/m.exec(read("../mise.toml").toString())?.[1];
    expect(typst_version(), "see 'Updating Typst' in AGENTS.md").toBe(pinned);
  });

  it("says where in a template an error is", () => {
    compiler.add_file("/bad.typ", new TextEncoder().encode("fine\n#nope"));
    expect(() => compiler.pdf("/bad.typ", {})).toThrow("bad.typ:2: unknown variable: nope");
  });

  it("previews as SVG", () => {
    compiler.add_file(
      "/model.json",
      new TextEncoder().encode(process_text_for_booklet(TEXT, "T", "A", 2)),
    );
    expect(compiler.svg("book.typ", { json_path: "/model.json" })).toMatch(/^<svg/);
  });
});

describe("the tools page's documents compile", () => {
  it("sets a booklet", () => {
    expect(pdf("book.typ", process_text_for_booklet(TEXT, "A Book", "A Tester", 2))).toMatch(
      /^%PDF/,
    );
  });

  it("sets a Chinese booklet in the Chinese faces", () => {
    const json = process_text_for_booklet("猫坐在垫子上，狗看着猫。", "猫", "作者", 2);
    expect(pdf("book.typ", json)).toContain("NotoSerifCJKsc");
  });

  it("sets cutouts, with the bold italic their context words need", () => {
    const json = process_text_for_cutouts(TEXT, "Cutouts", "A Tester", 2);
    expect(pdf("tokenized-cutouts.typ", json)).toContain("LibertinusSerif-BoldItalic");
  });

  for (const colours of [3, 5, 7, 8, 12]) {
    it(`sets all three ledger documents with ${colours} counter colours`, () => {
      const json = ledgerJson(2, colours, 3);
      const set = JSON.parse(json);
      expect(set.palette).toHaveLength(colours);
      expect(set.columns).toBe(columnsFor(colours));

      expect(pdf("ledger.typ", json, { prefill: "prefixes" })).toMatch(/^%PDF/);
      expect(pdf("ledger-counters.typ", json)).toMatch(/^%PDF/);
      expect(pdf("ledger-text.typ", json)).toMatch(/^%PDF/);
    }, 120_000);
  }

  for (const prefill of ["prefixes", "followers", "tallies"]) {
    it(`sets ledger sheets printed with ${prefill}`, () => {
      expect(pdf("ledger.typ", ledgerJson(2, 8), { prefill })).toMatch(/^%PDF/);
    }, 120_000);
  }

  it("sets a trigram ledger", () => {
    expect(pdf("ledger.typ", ledgerJson(3, 8, 2), { prefill: "followers" })).toMatch(/^%PDF/);
  }, 120_000);
});
