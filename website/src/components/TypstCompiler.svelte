<script lang="ts">
  import { extractTextFromDocx, extractTextFromPdf, getFileType } from "../lib/fileExtract";
  import {
    clearError,
    compileDocument,
    type CompilerState,
    createInitialState,
    initCompiler,
    type LedgerDocument,
    type LedgerPrefill,
    setError,
    type Status,
    type Workflow,
  } from "../lib/typstCompiler";
  import {
    columnsFor,
    KNOWN_COLOURS,
    knownColour,
    LEDGER_PRESETS,
    MAX_COLOURS,
    MIN_COLOURS,
    paletteProblem,
    resizePalette,
  } from "../lib/ledger";

  let compilerState = $state<CompilerState>(createInitialState());
  let inputText = $state("");
  let inputTitle = $state("");
  let inputAuthor = $state("");
  let ngramSize = $state(2);
  let workflow = $state<Workflow>("booklet");
  let fileName = $state("");
  // The ledger's own knobs: the room's counter colours (a preset's, or the
  // visitor's own), what the rows come printed with, and the group size.
  const OWN = "own";
  let ledgerPreset = $state(LEDGER_PRESETS[0].id);
  let ownPalette = $state(resizePalette(LEDGER_PRESETS[0].palette, 4));
  let ledgerPrefill = $state<LedgerPrefill>("prefixes");
  let ledgerSheets = $state<number | null>(null);

  let ledgerPalette = $derived(
    LEDGER_PRESETS.find((p) => p.id === ledgerPreset)?.palette ?? ownPalette,
  );
  let ledgerColumns = $derived(columnsFor(ledgerPalette.length));
  let ledgerCycles = $derived(Math.floor(ledgerPalette.length / ledgerColumns));
  let ledgerUnused = $derived(ledgerPalette.slice(ledgerCycles * ledgerColumns));

  let hasInput = $derived(inputText.trim().length > 0 && inputTitle.trim().length > 0);
  // From a click until its document is done, loading the compiler included.
  let isBusy = $state(false);

  function updateState(updater: (s: CompilerState) => CompilerState) {
    compilerState = updater(compilerState);
  }

  // The compiler and its fonts are a 13 MB download, so they wait until the
  // visitor starts on the form. A failed load is dropped, so the next click
  // tries again.
  let loading: Promise<boolean> | undefined;
  async function loadCompiler(): Promise<boolean> {
    loading ??= initCompiler(updateState);
    const loaded = await loading;
    if (!loaded) loading = undefined;
    return loaded;
  }

  const MAX_FILE_SIZE = 10 * 1024 * 1024;
  const EXTRACTION_TIMEOUT = 30000;

  function extractWithTimeout<T>(promise: Promise<T>): Promise<T> {
    return Promise.race([
      promise,
      new Promise<never>((_, reject) =>
        setTimeout(
          () => reject(new Error("Extraction timed out after 30 seconds")),
          EXTRACTION_TIMEOUT,
        ),
      ),
    ]);
  }

  async function handleFileUpload(event: Event) {
    const target = event.target as HTMLInputElement;
    const file = target.files?.[0];
    if (!file) return;

    updateState((s) => clearError(s));

    if (file.size > MAX_FILE_SIZE) {
      updateState((s) => ({
        ...s,
        errorMessage: `File too large (${(file.size / 1024 / 1024).toFixed(1)}MB). Maximum size is 10MB.`,
      }));
      target.value = "";
      return;
    }

    fileName = file.name;
    const fileType = getFileType(file.name);

    if (!fileType) {
      const ext = file.name.includes(".") ? file.name.split(".").pop() : "unknown";
      updateState((s) => ({
        ...s,
        errorMessage: `Unsupported file type (.${ext}). Use .txt, .md, .docx, or .pdf files.`,
      }));
      target.value = "";
      return;
    }

    const baseName = file.name.replace(/\.[^.]+$/, "");

    try {
      let content: string;

      if (fileType === "txt" || fileType === "md") {
        content = await file.text();
      } else if (fileType === "docx") {
        const arrayBuffer = await file.arrayBuffer();
        const result = await extractWithTimeout(extractTextFromDocx(arrayBuffer));
        content = result.text;
      } else if (fileType === "pdf") {
        const arrayBuffer = await file.arrayBuffer();
        content = await extractWithTimeout(extractTextFromPdf(arrayBuffer));
      } else {
        return;
      }

      inputText = content;
      if (!inputTitle) {
        inputTitle = baseName.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
      }
    } catch (error) {
      updateState((s) => ({
        ...s,
        errorMessage: `Failed to read file: ${(error as Error).message}`,
      }));
      target.value = "";
    }
  }

  async function handleCompile(outputType: "svg" | "pdf", document: LedgerDocument = "sheets") {
    if (isBusy || !hasInput) return;
    const problem = workflow === "ledger" ? paletteProblem(ledgerPalette) : null;
    if (problem) {
      updateState((s) => ({ ...setError(s, problem), warning: "" }));
      return;
    }
    isBusy = true;
    if (await loadCompiler()) {
      await compileDocument(
        {
          text: inputText,
          title: inputTitle,
          author: inputAuthor,
          ngramSize,
          workflow,
          outputType,
          ledger: {
            palette: ledgerPalette,
            prefill: ledgerPrefill,
            // An empty box binds to null, and the min= on a number input is
            // advisory: anything under one means "as many as the text fills".
            sheets: ledgerSheets !== null && ledgerSheets >= 1 ? ledgerSheets : undefined,
            document,
          },
        },
        updateState,
      );
    }
    isBusy = false;
  }

  // What each choice leaves the room to do; the labels are too short to say it
  // and a select truncates anything longer.
  const PREFILL_HINTS: Record<LedgerPrefill, string> = {
    prefixes: "the followers and their tallies are discovered as the text is read",
    followers: "the followers are printed, so only the tallies are left to make",
    tallies: "the whole trained model, printed: a worked example or an answer key",
  };

  const COLOUR_COUNTS = Array.from(
    { length: MAX_COLOURS - MIN_COLOURS + 1 },
    (_, i) => MIN_COLOURS + i,
  );

  // A name we know brings its colour with it; the picker then adjusts the shade.
  function renameColour(index: number, name: string) {
    const hex = knownColour(name)?.hex ?? ownPalette[index].hex;
    ownPalette[index] = { name, hex };
  }

  function statusLabel(status: Status): string {
    switch (status) {
      case "idle":
        return "The compiler loads when you start (about 13 MB).";
      case "loading":
        return "Loading compiler...";
      case "ready":
        return "Compiler ready";
      case "compiling":
        return "Compiling...";
      case "success":
        return "Done";
      case "error":
        return "Error occurred. Try again, or refresh the page.";
    }
  }

  function statusIcon(status: Status): string {
    switch (status) {
      case "idle":
        return "none";
      case "ready":
      case "success":
        return "check";
      case "error":
        return "error";
      default:
        return "spinner";
    }
  }
</script>

<div class="typst-compiler" onfocusin={loadCompiler}>
  <div class="input-section">
    <h3>Input text</h3>

    <div class="file-upload">
      <label class="file-label">
        <input
          type="file"
          accept=".txt,.md,.markdown,.docx,.pdf"
          class="file-input sr-only"
          onchange={handleFileUpload}
        />
        <span class="file-button">Choose file</span>
        <span class="file-name">{fileName || "No file chosen"}</span>
      </label>
    </div>

    <div class="text-input">
      <textarea
        bind:value={inputText}
        placeholder="Or paste your text here..."
        rows="8"
        aria-label="Training text"></textarea>
    </div>

    <div class="metadata-inputs">
      <div class="input-group">
        <label for="typst-title-input">Title</label>
        <input
          id="typst-title-input"
          type="text"
          bind:value={inputTitle}
          placeholder="Document title (required)"
        />
      </div>
      <div class="input-group">
        <label for="typst-author-input">Author</label>
        <input
          id="typst-author-input"
          type="text"
          bind:value={inputAuthor}
          placeholder="Author name (optional)"
        />
      </div>
    </div>
  </div>

  <div class="options-section">
    <h3>Options</h3>

    <div class="option-row">
      <div class="option-group">
        <label for="typst-ngram-select">N-gram size</label>
        <select id="typst-ngram-select" bind:value={ngramSize}>
          <option value={2}>Bigram (n=2)</option>
          <option value={3}>Trigram (n=3)</option>
          <option value={4}>4-gram (n=4)</option>
        </select>
      </div>

      <div class="option-group">
        <label for="typst-workflow-select">Output type</label>
        <select id="typst-workflow-select" bind:value={workflow}>
          <option value="booklet">Booklet (dice lookup tables)</option>
          <option value="ledger">Ledger (tally sheets and counters)</option>
          <option value="cutouts">Cutouts (printable token cards)</option>
        </select>
      </div>
    </div>

    {#if workflow === "ledger"}
      <div class="option-row ledger-options">
        <div class="option-group">
          <label for="typst-ledger-prefill-select">Printed on the sheets</label>
          <select id="typst-ledger-prefill-select" bind:value={ledgerPrefill}>
            <option value="prefixes">Prefixes only</option>
            <option value="followers">Prefixes and followers</option>
            <option value="tallies">Everything</option>
          </select>
          <p class="hint">{PREFILL_HINTS[ledgerPrefill]}</p>
        </div>
        <div class="option-group">
          <label for="typst-ledger-sheets-input">Sheets (group size)</label>
          <input
            id="typst-ledger-sheets-input"
            type="number"
            min="1"
            step="1"
            bind:value={ledgerSheets}
            placeholder="As many as the text fills"
          />
        </div>
      </div>

      <fieldset class="palette">
        <legend>Counter colours</legend>
        <div class="presets">
          {#each LEDGER_PRESETS as { id, label, palette } (id)}
            <label class="preset">
              <input type="radio" name="typst-ledger-preset" value={id} bind:group={ledgerPreset} />
              <span>{label}</span>
              <span class="swatches" aria-hidden="true">
                {#each palette as colour (colour.name)}
                  <span class="swatch" style:background={colour.hex}></span>
                {/each}
              </span>
            </label>
          {/each}
          <label class="preset">
            <input type="radio" name="typst-ledger-preset" value={OWN} bind:group={ledgerPreset} />
            <span>Build your own</span>
          </label>
        </div>

        {#if ledgerPreset === OWN}
          <p class="hint" id="typst-ledger-palette-hint">
            Type each colour's name, and click its swatch to set the shade. The names are printed on
            the sheets.
          </p>
          <div class="option-group palette-count">
            <label for="typst-ledger-colours-select">Number of colours</label>
            <select
              id="typst-ledger-colours-select"
              bind:value={
                () => ownPalette.length, (count) => (ownPalette = resizePalette(ownPalette, count))
              }
            >
              {#each COLOUR_COUNTS as count (count)}
                <option value={count}>{count}</option>
              {/each}
            </select>
          </div>
          <ol class="palette-colours">
            {#each ownPalette as colour, i (i)}
              <li>
                <input
                  type="color"
                  aria-label={`Shade of colour ${i + 1}`}
                  bind:value={ownPalette[i].hex}
                />
                <input
                  type="text"
                  aria-label={`Name of colour ${i + 1}`}
                  aria-describedby="typst-ledger-palette-hint"
                  list="typst-ledger-colour-names"
                  maxlength="14"
                  autocomplete="off"
                  autocapitalize="none"
                  required
                  value={colour.name}
                  oninput={(event) => renameColour(i, event.currentTarget.value)}
                />
              </li>
            {/each}
          </ol>
          <datalist id="typst-ledger-colour-names">
            {#each KNOWN_COLOURS as { name } (name)}
              <option value={name}></option>
            {/each}
          </datalist>
        {/if}
        <p class="hint" aria-live="polite">
          Each row gets {ledgerColumns} boxes{ledgerCycles === 1
            ? ", in the same colours all the way down."
            : `, and the colours repeat every ${ledgerCycles} rows.`}
          {#if ledgerUnused.length > 0}
            {ledgerPalette.length} colours don't divide into equal rows, so
            {ledgerUnused.map((c) => c.name).join(" and ")} won't be used.
          {/if}
        </p>
      </fieldset>
    {/if}
  </div>

  <div class="controls">
    <button disabled={isBusy || !hasInput} onclick={() => handleCompile("svg")}>
      {workflow === "ledger" ? "Preview sheets (SVG)" : "Preview (SVG)"}
    </button>
    {#if workflow === "ledger"}
      <button disabled={isBusy || !hasInput} onclick={() => handleCompile("pdf", "sheets")}>
        Download sheets PDF
      </button>
      <button disabled={isBusy || !hasInput} onclick={() => handleCompile("pdf", "counters")}>
        Download counters PDF
      </button>
      <button disabled={isBusy || !hasInput} onclick={() => handleCompile("pdf", "text")}>
        Download text PDF
      </button>
    {:else}
      <button disabled={isBusy || !hasInput} onclick={() => handleCompile("pdf")}>
        Download PDF
      </button>
    {/if}
  </div>

  {#if compilerState.errorMessage}
    <div class="error-banner" role="alert">
      <span class="error-icon">&#10007;</span>
      <span class="error-text">{compilerState.errorMessage}</span>
      <button
        class="error-dismiss"
        onclick={() => updateState((s) => clearError(s))}
        aria-label="Dismiss error">&times;</button
      >
    </div>
  {/if}

  {#if compilerState.warning}
    <p class="warning-banner" role="status">{compilerState.warning}</p>
  {/if}

  <div class="status-indicator {compilerState.status}">
    {#if statusIcon(compilerState.status) !== "none"}
      <span class="status-icon">
        {#if statusIcon(compilerState.status) === "spinner"}
          <span class="spinner"></span>
        {:else if statusIcon(compilerState.status) === "check"}
          <span>&#10003;</span>
        {:else}
          <span>&#10007;</span>
        {/if}
      </span>
    {/if}
    <span class="status-text">{statusLabel(compilerState.status)}</span>
  </div>

  <details class="log-details">
    <summary>Show log</summary>
    <div class="status-log {compilerState.status}">
      <pre>{compilerState.log.join("\n")}</pre>
    </div>
  </details>

  {#if compilerState.previewHtml}
    <div class="preview">
      {@html compilerState.previewHtml}
    </div>
  {/if}
</div>

<style>
  .typst-compiler {
    margin: 1.5rem 0;
  }

  .error-banner {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.75rem 1rem;
    border-radius: var(--at-border-radius);
    margin-bottom: 1rem;
    background: var(--at-error-soft);
    border: 1px solid color-mix(in srgb, var(--at-error) 50%, transparent);
    color: var(--at-error);
    font-size: 0.9rem;
  }

  .warning-banner {
    padding: 0.75rem 1rem;
    border-radius: var(--at-border-radius);
    margin: 0 0 1rem;
    background: var(--at-warning-soft);
    border: 1px solid color-mix(in srgb, var(--at-warning) 50%, transparent);
    font-size: 0.9rem;
  }

  .error-icon {
    flex-shrink: 0;
    font-weight: bold;
  }

  .error-text {
    flex: 1;
  }

  .error-dismiss {
    background: none;
    border: none;
    color: inherit;
    font-size: 1.25rem;
    cursor: pointer;
    padding: 0 0.25rem;
    line-height: 1;
    opacity: 0.7;
  }

  .error-dismiss:hover {
    opacity: 1;
  }

  .status-indicator {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.75rem 1rem;
    border-radius: var(--at-border-radius);
    margin-bottom: 1rem;
    font-size: 0.9rem;
  }

  .status-indicator.idle,
  .status-indicator.loading {
    background: var(--at-bg-alt);
    border: 1px solid var(--at-border);
    color: var(--at-text-secondary);
  }

  .status-indicator.ready,
  .status-indicator.success {
    background: var(--at-success-soft);
    border: 1px solid color-mix(in srgb, var(--at-success) 50%, transparent);
    color: var(--at-success);
  }

  .status-indicator.compiling {
    background: var(--at-warning-soft);
    border: 1px solid color-mix(in srgb, var(--at-warning) 50%, transparent);
    color: var(--at-warning);
  }

  .status-indicator.error {
    background: var(--at-error-soft);
    border: 1px solid color-mix(in srgb, var(--at-error) 50%, transparent);
    color: var(--at-error);
  }

  .status-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.25rem;
    height: 1.25rem;
  }

  .spinner {
    width: 1rem;
    height: 1rem;
    border: 2px solid currentColor;
    border-right-color: transparent;
    border-radius: 50%;
    animation: spin 0.75s linear infinite;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }

  /* Still a spinner, so "busy" stays legible, just not a blur. */
  @media (prefers-reduced-motion: reduce) {
    .spinner {
      animation-duration: 2s;
    }
  }

  .input-section,
  .options-section {
    margin-bottom: 1.5rem;
  }

  .input-section h3,
  .options-section h3 {
    margin: 0 0 0.75rem;
    font-size: 1rem;
    font-weight: 600;
  }

  .file-upload {
    margin-bottom: 0.75rem;
  }

  .file-label {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    cursor: pointer;
  }

  .file-button {
    background: var(--at-bg-alt);
    border: 1px solid var(--at-border);
    padding: 0.5rem 1rem;
    border-radius: var(--at-border-radius);
    font-size: 0.9rem;
    transition: background-color 0.2s;
    color: var(--at-text);
  }

  .file-input:focus-visible ~ .file-button {
    outline: 2px solid var(--at-accent);
    outline-offset: 2px;
  }

  .file-button:hover {
    background: var(--at-bg-elevated);
  }

  .file-name {
    color: var(--at-text-secondary);
    font-size: 0.9rem;
  }

  .text-input textarea {
    width: 100%;
    padding: 0.75rem;
    border: 1px solid var(--at-border);
    border-radius: var(--at-border-radius);
    font-family: var(--font-mono);
    font-size: 0.85rem;
    resize: vertical;
    background: var(--at-bg);
    color: var(--at-text);
  }

  .text-input textarea:disabled {
    background: var(--at-bg-alt);
    cursor: not-allowed;
  }

  .metadata-inputs {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 1rem;
    margin-top: 0.75rem;
  }

  .input-group,
  .option-group {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .input-group label,
  .option-group label {
    font-size: 0.85rem;
    font-weight: 500;
    color: var(--at-text-secondary);
  }

  .input-group input,
  .option-group select {
    padding: 0.5rem 0.75rem;
    border: 1px solid var(--at-border);
    border-radius: var(--at-border-radius);
    font-size: 0.9rem;
    background: var(--at-bg);
    color: var(--at-text);
  }

  .input-group input:disabled,
  .option-group select:disabled {
    background: var(--at-bg-alt);
    cursor: not-allowed;
  }

  .option-row {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 1rem;
  }

  .ledger-options {
    margin-top: 1rem;
  }

  .option-group input[type="number"] {
    padding: 0.5rem 0.75rem;
    border: 1px solid var(--at-border);
    border-radius: var(--at-border-radius);
    font-size: 0.9rem;
    background: var(--at-bg);
    color: var(--at-text);
  }

  .option-group input[type="number"]:disabled {
    background: var(--at-bg-alt);
    cursor: not-allowed;
  }

  .palette {
    /* A fieldset won't shrink below its content without this. */
    min-inline-size: 0;
    margin: 1rem 0 0;
    padding: 0.75rem 1rem 1rem;
    border: 1px solid var(--at-border);
    border-radius: var(--at-border-radius);
  }

  .palette legend {
    padding: 0 0.35rem;
    font-size: 0.85rem;
    font-weight: 500;
    color: var(--at-text-secondary);
  }

  .presets {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-bottom: 0.75rem;
  }

  .preset {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem 0.75rem;
    border: 1px solid var(--at-border);
    border-radius: var(--at-border-radius);
    font-size: 0.9rem;
    cursor: pointer;
  }

  .preset:has(input:checked) {
    border-color: var(--at-accent);
    background: var(--at-bg-alt);
  }

  .preset input {
    flex: none;
    margin: 0;
    accent-color: var(--at-accent);
  }

  .swatches {
    display: flex;
    flex-wrap: wrap;
    gap: 0.2rem;
  }

  .swatch {
    inline-size: 0.8rem;
    block-size: 0.8rem;
    border-radius: 50%;
    border: 1px solid color-mix(in srgb, var(--at-text) 25%, transparent);
  }

  .palette-count {
    max-width: 10rem;
    margin-top: 0.75rem;
  }

  .palette-colours {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(10.5rem, 1fr));
    gap: 0.5rem 1rem;
    margin: 0.75rem 0;
    padding: 0;
    list-style: none;
  }

  .palette-colours li {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin: 0;
  }

  .palette-colours input[type="color"] {
    flex: none;
    inline-size: 2.5rem;
    block-size: 2.5rem;
    padding: 0.15rem;
    border: 1px solid var(--at-border);
    border-radius: var(--at-border-radius);
    background: var(--at-bg);
    cursor: pointer;
  }

  .palette-colours input[type="text"] {
    flex: 1;
    min-inline-size: 0;
    padding: 0.5rem 0.75rem;
    border: 1px solid var(--at-border);
    border-radius: var(--at-border-radius);
    font-size: 0.9rem;
    background: var(--at-bg);
    color: var(--at-text);
  }

  .palette-colours input[type="text"]:user-invalid {
    border-color: var(--at-error);
  }

  .hint {
    margin: 0.1rem 0 0;
    font-size: 0.8rem;
    line-height: 1.35;
    color: var(--at-text-secondary);
  }

  .controls {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-bottom: 1rem;
  }

  .controls button {
    background: var(--at-accent);
    color: var(--anu-white);
    border: none;
    padding: 0.75rem 1.5rem;
    border-radius: var(--at-border-radius);
    cursor: pointer;
    font-size: 1rem;
    font-family: inherit;
  }

  .controls button:hover:not(:disabled) {
    background: var(--at-accent-hover);
  }

  .controls button:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .log-details {
    margin: 1rem 0;
  }

  .log-details summary {
    cursor: pointer;
    color: var(--at-text-secondary);
    font-size: 0.875rem;
  }

  .status-log {
    padding: 1rem;
    border-radius: var(--at-border-radius);
    margin-top: 0.5rem;
    font-family: var(--font-mono);
    font-size: 0.8rem;
    max-height: 200px;
    overflow-y: auto;
    background: var(--at-bg-alt);
    border: 1px solid var(--at-border);
  }

  .status-log pre {
    margin: 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .preview {
    background: white;
    border: 1px solid var(--at-border);
    border-radius: var(--at-border-radius);
    padding: 1rem;
    margin-top: 1rem;
  }

  .preview :global(svg) {
    max-width: 100%;
    height: auto;
  }

  @media (width <= 640px) {
    .metadata-inputs,
    .option-row {
      grid-template-columns: 1fr;
    }
  }
</style>
