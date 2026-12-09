# LLMs Unplugged

Understanding how AI language models work starts with building one yourself.
This teaching project shows you how to create N-gram language models from
scratch---either by hand in 20 minutes with pen and paper, or with automated
tools that generate dice-powered text generation booklets.

The core insight is simple: language models predict what comes next by counting
word patterns. A bigram model asks "after seeing word X, what usually comes
next?" By building this yourself rather than treating it as a black box, you
develop intuition for how larger models work.

**Website**: [www.llmsunplugged.org](https://www.llmsunplugged.org)

This is a [Cybernetic Studio](https://github.com/ANUcybernetics/) artefact by
[Ben Swift](https://benswift.me) as part of the _Human-Scale AI_ project.

## What's in this repository

The lessons themselves live on the
[project website](https://www.llmsunplugged.org). This repository contains the
website source, printable supporting materials (the worksheets in the
`handouts/` directory), and the `llms_unplugged` CLI tool (in the `cli/`
directory) used to generate the pre-trained N-gram booklets and token cutouts
that the lessons use.

The `website/` directory contains the source for the project website at
[www.llmsunplugged.org](https://www.llmsunplugged.org).

## Which path should I take?

This project offers several entry points depending on your goals:

**Want to understand the fundamentals in 20 minutes?** Work through the
[Training](https://www.llmsunplugged.org/modules/training/) and
[Generation](https://www.llmsunplugged.org/modules/generation/) activities---the
pen-and-paper grid approach needs nothing more than a pencil and a d10 die.

**Teaching a class or workshop?** The
[lessons](https://www.llmsunplugged.org/lessons/) are ready-to-run sessions
built from the [activities](https://www.llmsunplugged.org/modules/), with slides,
presenter notes, timings and materials lists.

**Want to create your own materials?** You can
[generate them online](https://www.llmsunplugged.org/tools/) directly in your
browser---no installation required. Paste any text and get a booklet, a set of
cutouts, or a ledger set (sheets, counters and the training text), with the
counter colours set to match what your room has. If you prefer working offline
or want the options the browser does not expose, build the CLI tool from source
(see below).

## Printing a workshop

`make pack-<lesson-slug>` gathers every printout one lesson needs, for every
length it runs at, and zips it into `out/packs/` with a README saying what to
print for which length. The lesson page links the published pack, so a delivery
is a download rather than a page of commands retyped from the lesson entry:

```bash
make pack-my-first-language-model
make pack-how-ai-writes-stories
```

## Creating your own N-gram booklets

Process any text corpus into a typeset N-gram model booklet for dice-based text
generation.

You'll need:

- [Rust toolchain](https://rustup.rs/)
- [Typst](https://github.com/typst/typst/)

### Quickstart

```bash
# Build the CLI tool
cd cli && cargo build --release

# Generate a booklet (JSON + PDF) from the included sample text
./target/release/llms_unplugged pdf --target frankenstein-2-1 --input ../data/frankenstein.txt --out-dir out
```

The resulting PDF contains your N-gram model formatted for dice-roll-based text
generation. For all options see `--help`.

### Input file format

Your input text file must include YAML frontmatter with these keys:

```yaml
---
title: "Title of the Text"
author: "Author Name"
url: "https://source.url"
---
Your text content here...
```

The tokeniser lowercases text and keeps single-character punctuation (`.` `,`
`!` `?` `;` `:`) as separate tokens. Paired marks (quotes, brackets, em-dashes)
are dropped; apostrophes inside contractions are preserved.

### Subcommands and key options

- `build` - Produce JSON only.
  - `--n <N>`: N-gram size (default 2)
  - `--books <N>`: Split large models into multiple JSON files
  - `--raw`: Emit raw counts (no dice scaling)
- `pdf` - Produce PDFs (and JSON if needed).
  - `--target name-n-books`: Matches Makefile targets (e.g. `frankenstein-3-2`)
  - `--paper-size`, `--columns`, `--template book.typ`, `--subtitle`
  - `--pdf-only` / `--json-only` for incremental builds
- `tsv` - Export a bigram TSV matrix for spreadsheets (n=2 only).
- `cutouts` - Generate printable token cutouts for the cutouts flavour of the
  Training and Generation activities.
  - `--n <N>`: prefix length (cutouts show `n - 1` prefix words + token)
  - `--paper-size`: paper size (default `a4`)
  - `--duplex`: emit a double-sided PDF where each cutout page is paired with a
    mirrored back, so the same cutouts appear on both faces of each sheet. Print
    with "flip on short edge" binding (currently hard-coded to a4 landscape).
  - `--tool NAME[:COUNT]`: inject a tool-trigger cutout for the Agentic AI
    activity (e.g. `--tool VOTE` or `--tool ACTION:5`). `COUNT` defaults to 3 and
    seeds that many trigger copies at the top `COUNT` most common previous-word
    contexts in the corpus, so triggers fire from positions where the corpus is
    already variable. Repeat the flag to add multiple tools. Triggers render in
    a distinct black-on-gold style so they remain visually unambiguous even when
    the corpus contains the same word.
  - `--shuffle` (with optional `--seed`): emit cutouts in random rather than
    corpus order. Cutting destroys the ordering anyway, so this only matters if
    the uncut pages might be read before they're cut.
- `sheets` - Generate per-participant search sheets: the cutouts activity with
  the cutting taken out. The corpus is shuffled and dealt round-robin into one
  page per person, so every entry is on exactly one sheet and the model exists
  only across the whole room. Participants search their own sheet for the
  context just called out and read out the next word, so a common continuation
  puts more hands in the air than a rare one. The deal groups entries by context
  and spreads each context across as many sheets as it has occurrences, which
  minimises the case that flattens the show of hands: one person holding several
  matches for the same context can still only answer once. It can't be
  eliminated --- a context occurring more often than there are participants has
  to double up somewhere --- so the effect is reduced rather than removed. The
  PDF leads with a one-page teacher brief, then one page per participant.
  - `--sheets <N>`: pin the number of participants. Omit it and the count
    follows the corpus: the sheets keep the density `--rows` asks for, and a
    longer text simply needs more of them
  - `--n <N>`: prefix length (default 2)
  - `--sort`: order each sheet by context instead of shuffling it, turning the
    sheet into a lookup table --- a good second round, once the class has felt
    how slow an unsorted search is
  - `--seed <N>`: reproducible deal
  - `--rows <N>` (default 18): rows of pairs on a sheet. Rows stretch to fill
    the page, so this is the density knob, and unless `--sheets` pins the count
    it also decides how many sheets there are.
  - `--columns`, `--font-size`, `--paper-size`: the rest of the sheet density.
    Columns default to 4 for bigrams and narrow as `n` grows. A pair too wide
    for its column takes two columns rather than wrapping into the row below, so
    how many sheets a corpus needs depends on how long its words are; the
    command works that out from the real typesetting.
- `ledger` - Generate ledger sheets: the model as a table with one row per
  prefix, each row holding follower cells with a coloured tally strip beside
  every follower. Training is tallying by hand; generation is a bag of counters,
  one per tally mark in the colour of its strip, so the counter drawn names the
  follower. The strips are coloured by column rather than by word, and the
  room's counter colours cycle down the rows a rowful at a time, so a prefix
  that runs past the columns continues onto the rows below and still gives the
  bag distinct colours. The prefixes are dealt across a group's sheets in
  alphabetical runs, each sheet's header naming the first and last prefix it
  holds. The PDF leads with a one-page facilitator brief, then one page per
  sheet. A `counters.pdf` of coloured squares to cut up lands beside it: print
  it double-sided (the layout is symmetric, so either binding works) for 8
  counters of each colour per A4 sheet. So does a `text.pdf`: the text as the
  tokeniser read it, one token per box, for whoever reads it aloud in the
  training round. A solid box marks where a token, read as the first of a pair,
  starts a new row; a dashed box marks one whose row is already on the sheet.
  - `--sheets <N>`: the group size. Omit it and the count follows the corpus at
    the `--rows` density
  - `--palette <JSON|@FILE>`: the colours the room's counters come in, as a JSON
    array of `{"name": ..., "hex": ...}` entries --- inline, or `@` a file of
    them. Everything that needs a colour reads this list: the strips, their
    printed names, the counters page and the brief's key and counts. The default
    is the twelve in `cli/ledger-palette.json`; a room with counters in four or
    eight colours passes `@cli/ledger-palette-four.json` or
    `@cli/ledger-palette-eight.json`, or its own list. The website's generator
    offers the first four, eight or twelve of the default rather than an
    arbitrary list
  - `--prefill prefixes|followers` (default `prefixes`): what the sheets come
    printed with. `prefixes` leaves the followers to be discovered as the text
    is read; `followers` leaves only the tallies to make
  - `--blank`: sheets of empty rows with no corpus (one, unless `--sheets`), for
    a group training on a text of its own
  - `--brief-counters <N>` (with `--brief generic`): the largest tally anywhere
    in the pack, so the brief can ask the room to bring that many counters of
    each colour. One set's run can't work that number out, so you pass it in.
    Left out, the brief asks for enough without naming a number
  - `--even-pages`: pad the sheets to an even page count, so a set printed
    double-sided ends on a whole leaf and the next set bound after it starts on
    a fresh one
  - `--columns <N>` (default 4), `--rows <N>` (default 12): follower cells on a
    row and rows on a page. The rows cycle through the palette `--columns` at a
    time, so twelve colours colour three rows and eight colour two; the command
    warns about any prefix that runs past them
  - `--max-followers <N>`: keep only the `N` commonest followers of each prefix
    and drop the rest, which is top-k sampling applied to the sheet. Set it to
    `--columns` and every prefix fits one row however long the text, so a set
    can be sized for the vocabulary it should have rather than cut back until
    its widest row fits. Survivors keep the order the sheet prints them in, and
    a row always keeps at least one follower. The tallies printed are then the
    kept followers' counts, so a `--prefill tallies` sheet is no longer what
    tallying that text by hand would produce, where the colours repeat
  - `--n <N>`, `--title`, `--author`, `--paper-size` as for `sheets`

The command also warns when a set has a context that can be drawn but has no row
of its own --- almost always the text's last token, when the budget leaves it
appearing nowhere else. A group that reaches one has nothing to look up, so it
is worth clearing (usually with a different `--max-tokens`) before printing.
`ops/ledger-sweep.py` sweeps budgets and reports the same thing in its `dead`
column, alongside the row and colour counts a room would need.

`cutouts`, `sheets` and `ledger` all open their handout with a brief --- the
facilitator brief, or the cutouts' instructions --- and all three take `--brief`
to say where it goes:

- `bound` (the default): the first page(s) of the handout; suited to a single
  set printed on its own
- `separate`: its own `brief.pdf` beside the handout, still describing this set.
  The handout is then only the pages people are given, which suits a brief that
  stays on the lectern (the 15-minute talk's set in `cli/Makefile`) or a pack of
  sets
- `generic` (ledger only): its own `brief.pdf`, describing the activity rather
  than this set --- no corpus named, no statistics quoted --- so one copy is the
  instruction sheet for a pack of several sets. The briefs for `cutouts` and
  `sheets` are built around a worked example drawn from the corpus, which has
  no corpus-neutral form, so those two don't take `generic`
- `none`: no brief at all

Every subcommand also takes `--max-tokens <N>`, which reads only the first N
tokens of the text (of each text, when several are given). The activities scale
with the text --- a ledger row per prefix, a search sheet per so many pairs ---
so this is how to size them without editing the corpus file; the briefs say "the
first N tokens of" so nobody mistakes the set for the whole text.

- `sample` - Build an N-gram model in memory from a corpus and sample text from
  it. Useful as a sanity check on the model without printing a booklet.
  - `--input <FILE>`, `--n <N>` (default 2)
  - `--prompt <WORDS>`: starting text (must have at least `n - 1` normalised
    tokens; is run through the same tokeniser as the corpus)
  - `--tokens <N>`: number of tokens to sample (default 50)
  - `--seed <U64>`: optional, for reproducible output
  - On dead-end (a sampled context with no successors) the partial output is
    printed to stdout, an error is written to stderr, and the command exits 1.

By default, counts are apportioned across the faces of k d10 dice (e.g., 0-9,
0-99, 0-999), making it easy to add more dice for larger ranges.

### How the pipeline works

```
text file → Rust CLI → model.json → Typst → PDF booklet
```

The Rust tool (`cli/src/`) loads the corpus, tokenises it with a normaliser
whose casing rules are decided across the whole text, and counts the N-grams
into a model whose entries and statistics are written out as `model.json`. The
Typst template (`cli/book.typ`) reads that file and typesets it into a printable
booklet with guide words, proper pagination, and dice-roll ranges.

For large trigram models, use the `-b` flag to split across multiple books.

### Project structure

- `cli/` - Rust CLI tool and booklet generation pipeline
  - `src/` - Rust source code for N-gram processing and CLI
  - `book.typ` - Main booklet template
  - `ledger-palette.json` - The ledger's default counter colours, with
    `ledger-palette-four.json` and `ledger-palette-eight.json` for a room with
    counters in four or eight of them
- `data/` - Input text corpora (\*.txt files with YAML frontmatter)
- `handouts/` - Printable materials (worksheets, designer references)
- `website/` - Project website source (Astro)
- `backlog/` - Task management

### Testing

```bash
# Rust CLI tests (from cli/ directory)
cd cli && cargo test

# Website tests (from website/ directory)
cd website && pnpm test
```

Tests cover capitalisation rules, tokenisation edge cases, and full integration
tests. Test output must be pristine with zero failures.

## Citation

If you use these teaching materials, please cite them:

```bibtex
@misc{swift2025llmsunplugged,
  author = {Swift, Ben},
  title = {LLMs Unplugged: Understand how AI language models work by building one yourself.},
  year = {2025},
  publisher = {Zenodo},
  doi = {10.5281/zenodo.17403824},
  url = {https://doi.org/10.5281/zenodo.17403824}
}
```

## Author

(c) 2025 Ben Swift

This work is a project of the _Cybernetic Studio_ at the
[ANU School of Cybernetics](https://cybernetics.anu.edu.au).

## License

Source code for this project is licensed under the MIT License. See the
[LICENSE](./LICENSE) file for details.

Documentation (in `handouts/`) and any typeset "N-gram model booklets" are
licenced under a CC BY-SA 4.0 licence. See
[handouts/LICENSE](./handouts/LICENSE) for the full licence text.

Source text licenses used as input for the language model remain as described in
their original sources.
