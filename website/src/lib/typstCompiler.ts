import { trackEvent } from "./analytics";
import { columnsFor, type PaletteEntry, repeatedColoursWarning } from "./ledger";
import type { Compiler } from "../typst-pkg/typst_wasm.js";
// Every face the templates use, since the compiler has only the fonts it's
// handed. They are uncompressed OTF/TTF because Typst can't read woff2. The
// subsets come from scripts/subset-booklet-fonts.py; the full faces are Typst's
// own, whole because they set the visitor's text.
import libertinusSansRegularUrl from "../assets/fonts/LibertinusSans-Regular-subset.otf?url";
import libertinusSansBoldUrl from "../assets/fonts/LibertinusSans-Bold-subset.otf?url";
import monaspaceArgonUrl from "../assets/fonts/MonaspaceArgon-Regular-subset.otf?url";
import publicSansRegularUrl from "../assets/fonts/PublicSans-Regular-subset.otf?url";
import publicSansBoldUrl from "../assets/fonts/PublicSans-Bold-subset.otf?url";
import libertinusSerifRegularUrl from "../assets/fonts/LibertinusSerif-Regular.otf?url";
import libertinusSerifBoldUrl from "../assets/fonts/LibertinusSerif-Bold.otf?url";
import libertinusSerifItalicUrl from "../assets/fonts/LibertinusSerif-Italic.otf?url";
import libertinusSerifBoldItalicUrl from "../assets/fonts/LibertinusSerif-BoldItalic.otf?url";
import libertinusSerifSemiboldUrl from "../assets/fonts/LibertinusSerif-Semibold.otf?url";
import dejaVuSansMonoUrl from "../assets/fonts/DejaVuSansMono.ttf?url";
// The Chinese faces are 3 MB gzipped, so they wait for a text that needs them.
import serifCjkFontUrl from "../assets/fonts/NotoSerifCJKsc-Regular-subset.otf?url";
import sansCjkFontUrl from "../assets/fonts/NotoSansCJKsc-Regular-subset.otf?url";

export const FONT_URLS = [
  libertinusSansRegularUrl,
  libertinusSansBoldUrl,
  monaspaceArgonUrl,
  publicSansRegularUrl,
  publicSansBoldUrl,
  libertinusSerifRegularUrl,
  libertinusSerifBoldUrl,
  libertinusSerifItalicUrl,
  libertinusSerifBoldItalicUrl,
  libertinusSerifSemiboldUrl,
  dejaVuSansMonoUrl,
];
export const CJK_FONT_URLS = [serifCjkFontUrl, sansCjkFontUrl];

// The CLI's own templates, and the images they place, straight from cli/.
const TEMPLATES = import.meta.glob<string>(
  ["../../../cli/*.typ", "../../../cli/socy-logo-bw.svg", "../../../cli/lockup-light.svg"],
  { query: "?raw", import: "default", eager: true },
);

export type Status = "idle" | "loading" | "ready" | "compiling" | "success" | "error";
export type Workflow = "booklet" | "cutouts" | "ledger";

/** What a ledger sheet comes printed with; see `--prefill` in cli/src/main.rs. */
export type LedgerPrefill = "prefixes" | "followers" | "tallies";
/** The three documents a ledger set prints, all read off one ledger.json. */
export type LedgerDocument = "sheets" | "counters" | "text";

export interface LedgerOptions {
  /** The room's counter colours, in the order the strips take them. */
  palette: readonly PaletteEntry[];
  prefill: LedgerPrefill;
  /** The group size. Absent, the sheet count follows the text. */
  sheets?: number;
  document: LedgerDocument;
}

export interface CompileRequest {
  text: string;
  title: string;
  author: string;
  ngramSize: number;
  workflow: Workflow;
  outputType: "svg" | "pdf";
  /** Read only when `workflow` is "ledger". */
  ledger: LedgerOptions;
}

export interface CompilerState {
  status: Status;
  log: string[];
  previewHtml: string;
  errorMessage: string;
  /** Something to know about a set that did compile; empty when there's nothing. */
  warning: string;
}

let compiler: Compiler | null = null;
let wasmModule: typeof import("../wasm-pkg/llms_unplugged.js") | null = null;
let cjkFontsLoaded = false;

const encoder = new TextEncoder();

/**
 * Whether a text has characters the Latin faces lack: everything from the
 * arrows up, which takes in all Chinese text and punctuation.
 */
export function needsCjkFonts(text: string): boolean {
  return /[\u2190-\u{10FFFF}]/u.test(text);
}

/** Give a compiler the templates, at the root so their relative paths resolve. */
export function addTemplates(target: Compiler): void {
  for (const [path, source] of Object.entries(TEMPLATES)) {
    target.add_file(path.split("/").at(-1)!, encoder.encode(source));
  }
}

async function addFonts(target: Compiler, urls: readonly string[]): Promise<void> {
  const fonts = await Promise.all(
    urls.map(async (url) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Could not load ${url} (${response.status})`);
      return response.bytes();
    }),
  );
  for (const font of fonts) target.add_font(font);
}

export function appendLog(state: CompilerState, message: string): CompilerState {
  const timestamp = new Date().toLocaleTimeString();
  return { ...state, log: [...state.log, `[${timestamp}] ${message}`] };
}

export function setError(state: CompilerState, message: string): CompilerState {
  return { ...appendLog(state, `Error: ${message}`), errorMessage: message };
}

export function clearError(state: CompilerState): CompilerState {
  return { ...state, errorMessage: "" };
}

export function createInitialState(): CompilerState {
  return {
    status: "idle",
    log: [],
    previewHtml: "",
    errorMessage: "",
    warning: "",
  };
}

/** The warning a ledger.json deserves, read off the set as it was dealt. */
export function ledgerWarning(json: string): string {
  const { sheets, palette } = JSON.parse(json);
  const entries = sheets.flatMap((sheet: { pages: unknown[][] }) => sheet.pages.flat());
  return repeatedColoursWarning(entries, palette.length) ?? "";
}

export async function initCompiler(
  onUpdate: (updater: (state: CompilerState) => CompilerState) => void,
): Promise<boolean> {
  onUpdate((s) => ({
    ...appendLog(clearError(s), "Loading the Typst compiler and fonts..."),
    status: "loading",
  }));

  try {
    const typst = await import("../typst-pkg/typst_wasm.js");
    await typst.default();
    const loaded = new typst.Compiler();
    addTemplates(loaded);
    await addFonts(loaded, FONT_URLS);

    onUpdate((s) => appendLog(s, "Loading text processing WASM module..."));
    const wasm = await import("../wasm-pkg/llms_unplugged.js");
    await wasm.default();
    wasmModule = wasm;
    compiler = loaded;

    onUpdate((s) => ({
      ...appendLog(s, `Ready (Typst ${typst.typst_version()})`),
      status: "ready",
    }));
    return true;
  } catch (error) {
    // The text-processing wasm rejects with a bare string, not an Error.
    const msg = error instanceof Error ? error.message : String(error);
    onUpdate((s) => ({
      ...setError(s, msg),
      status: "error",
    }));
    return false;
  }
}

/** The template a request compiles, and the Typst inputs it takes. */
export function templateFor(request: CompileRequest): {
  path: string;
  inputs: Record<string, string>;
} {
  const inputs = { json_path: "/model.json" };
  switch (request.workflow) {
    case "booklet":
      return { path: "book.typ", inputs };
    case "cutouts":
      return { path: "tokenized-cutouts.typ", inputs };
    case "ledger":
      switch (request.ledger.document) {
        case "sheets":
          return { path: "ledger.typ", inputs: { ...inputs, prefill: request.ledger.prefill } };
        case "counters":
          return { path: "ledger-counters.typ", inputs };
        case "text":
          return { path: "ledger-text.typ", inputs };
        default:
          throw new Error("Unknown ledger document");
      }
    default:
      throw new Error("Unknown workflow");
  }
}

/** The name a downloaded PDF gets: the title, what it is, and the n. */
export function outputFilename(request: CompileRequest): string {
  const what =
    request.workflow === "ledger" ? `ledger-${request.ledger.document}` : request.workflow;
  return `${sanitiseFilename(request.title)}-${what}-${request.ngramSize}gram.pdf`;
}

function describe(request: CompileRequest): string {
  const { workflow, ngramSize, ledger } = request;
  if (workflow !== "ledger") return `${workflow} (n=${ngramSize})`;
  const sheets =
    ledger.sheets === undefined ? "sheets to suit the text" : `${ledger.sheets} sheets`;
  return `ledger ${ledger.document} (n=${ngramSize}, ${ledger.palette.length} colours, ${sheets}, ${ledger.prefill} printed)`;
}

export async function compileDocument(
  request: CompileRequest,
  onUpdate: (updater: (state: CompilerState) => CompilerState) => void,
): Promise<void> {
  if (!compiler || !wasmModule) return;

  const { text, title, author, ngramSize, workflow, outputType, ledger } = request;
  onUpdate((s) => ({
    ...appendLog(clearError(s), `Processing text for ${describe(request)}...`),
    status: "compiling",
    warning: "",
  }));

  try {
    const safeAuthor = author.trim() || "Unknown";
    const safeTitle = title.trim();
    let jsonString: string;
    switch (workflow) {
      case "booklet":
        jsonString = wasmModule.process_text_for_booklet(text, safeTitle, safeAuthor, ngramSize);
        break;
      case "cutouts":
        jsonString = wasmModule.process_text_for_cutouts(text, safeTitle, safeAuthor, ngramSize);
        break;
      case "ledger":
        jsonString = wasmModule.process_text_for_ledger(
          text,
          safeTitle,
          safeAuthor,
          ngramSize,
          JSON.stringify(ledger.palette.map(({ name, hex }) => ({ name: name.trim(), hex }))),
          columnsFor(ledger.palette.length),
          ledger.sheets,
        );
        break;
    }

    const warning = workflow === "ledger" ? ledgerWarning(jsonString) : "";
    onUpdate((s) => ({ ...appendLog(s, "Text processed, updating model data..."), warning }));
    const { path, inputs } = templateFor(request);
    compiler.add_file(inputs.json_path, encoder.encode(jsonString));
    if (!cjkFontsLoaded && needsCjkFonts(jsonString)) {
      onUpdate((s) => appendLog(s, "Loading Chinese fonts..."));
      await addFonts(compiler, CJK_FONT_URLS);
      cjkFontsLoaded = true;
    }

    if (outputType === "svg") {
      onUpdate((s) => appendLog(s, "Compiling to SVG..."));
      const svg = compiler.svg(path, inputs);
      onUpdate((s) => ({
        ...appendLog(s, "SVG compilation successful!"),
        status: "ready",
        previewHtml: svg,
      }));
    } else {
      onUpdate((s) => appendLog(s, "Compiling to PDF..."));
      // slice() for its type: Blob won't take a possibly shared buffer.
      const pdfData = compiler.pdf(path, inputs).slice();
      const blob = new Blob([pdfData], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = outputFilename(request);
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      // A blob: download, which Plausible's file-download tracking can't see.
      trackEvent("Generate PDF", {
        workflow:
          request.workflow === "ledger" ? `ledger ${request.ledger.document}` : request.workflow,
      });
      onUpdate((s) => ({
        ...appendLog(s, "PDF generated and download started!"),
        status: "ready",
      }));
    }
  } catch (error) {
    // The text-processing wasm rejects with a bare string, not an Error.
    const msg = error instanceof Error ? error.message : String(error);
    onUpdate((s) => ({
      ...setError(s, msg),
      status: "error",
    }));
  }
}

export function sanitiseFilename(title: string): string {
  return title
    .trim()
    .replace(/[^a-z0-9]/gi, "-")
    .toLowerCase();
}
