# LLMs Unplugged --- version {{version}} ({{date}})

LLMs Unplugged teaches how AI language models work by building one yourself,
with pen, paper and dice. This bundle is a dated snapshot of its tested lessons,
ready to print and teach.

The website, [www.llmsunplugged.org](https://www.llmsunplugged.org), is the
living version and always the better reference: it is kept up to date, it has
every lesson and activity (not just the ones here), and it has interactive widgets
and tools a PDF can't carry. Use this bundle when you need the materials offline
or want a fixed version to refer to.

To cite LLMs Unplugged, see `CITATION.cff`.

## What's here

Each lesson directory has a `slides/` folder holding each deck as two PDFs:
`*-slides.pdf` to project, and `*-presenter-guide.pdf`, which puts each slide's
speaker notes on the page after it. The printables sit beside it.

### my-first-language-model

[A 60-minute, 90-minute or 2-hour workshop](https://www.llmsunplugged.org/lessons/my-first-language-model/)
(high school to adults): train a language model on grid paper, then roll dice to
generate new text.

- `README.txt` --- what to print for which length, and how many copies
- `grid.pdf` --- the grid template, one per pair or group
- `training-text.pdf` --- the opening of _Green Eggs and Ham_, ready to tally
- `booklets/` --- pre-trained model booklets for the 90-minute and 2-hour
  versions; print one per pair or group. The decks walk through
  `the-man-from-snowy-river.pdf`; the others are alternatives

### how-ai-writes-stories

[A 60- or 90-minute school lesson](https://www.llmsunplugged.org/lessons/how-ai-writes-stories/)
(ages 10--16): groups generate stories from a finished ledger model by drawing
coloured counters, then train their own.

- `README.txt` --- how many copies of each PDF, and which pages go to which
  group
- the PDFs beside it --- the pre-tallied ledger sheets, blank sheets, training
  texts, counters and a one-page instruction sheet

### how-ai-writes-stories-cutouts

[A 90-minute primary-school lesson](https://www.llmsunplugged.org/lessons/how-ai-writes-stories-cutouts/)
(years 5--6): students build paper language models from picture-book cutouts and
use them to write stories.

- `cutouts/` --- token cutouts from three picture books; print two or three
  books' worth and cut them into strips before the lesson

### cli

Prebuilt `llms_unplugged` command-line tool, which generates booklets, cutouts,
ledgers and search sheets from any text. Unpack the archive for your platform:

- `x86_64-unknown-linux-gnu` --- Linux
- `aarch64-apple-darwin` --- macOS on Apple silicon
- `x86_64-apple-darwin` --- macOS on Intel
- `x86_64-pc-windows-msvc` --- Windows

Making PDFs also needs [Typst](https://typst.app/open-source/) on your `PATH`
(and [qpdf](https://qpdf.sourceforge.io/) for some subcommands). Run
`llms_unplugged --help` for the subcommands. The
[repository README](https://github.com/unplugged-fellowship/llms-unplugged) documents
them and the input text format; the source is in the separate
`llms-unplugged-{{version}}-source.zip` deposited alongside this bundle.

## Licence

Teaching materials (the decks and printables) are licensed under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) (see
`LICENSE-CC-BY-SA-4.0`); the CLI is MIT-licensed (see `LICENSE`). (c) Ben Swift.
