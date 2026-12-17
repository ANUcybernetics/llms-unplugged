# LLMs Unplugged

Website for [LLMs Unplugged](https://www.llmsunplugged.org) --- hands-on
teaching resources for understanding how large language models work, using pen,
paper, and dice. No computers required.

## Tech stack

- [Astro](https://astro.build) --- static site generator
- [Svelte 5](https://svelte.dev) --- interactive widgets (runes)
- MDX --- modules, lessons, talks and news with embedded components
- [astromotion](https://github.com/ANUcybernetics/astromotion) --- Reveal.js
  slide decks (`src/decks/`)
- [Typst](https://typst.app) --- the `/tools/` page compiles the CLI's Typst
  templates in the browser, with the compiler built from `../typst-wasm` and
  JSON from the committed wasm bundle in `src/wasm-pkg/` (built from `../cli`)
- TypeScript
- [pnpm](https://pnpm.io) --- package manager
- oxlint, oxfmt, stylelint and Vitest

## Development

```bash
pnpm install
pnpm run dev      # dev server with hot reload
pnpm run build    # production build to dist/
pnpm run preview  # preview the production build
pnpm run test     # run the test suite (build first: build.test reads dist/)
pnpm run check    # typecheck, lint, format check, tests and deck-fit check
pnpm run decks:check  # check every slide fits the fixed canvas
```

The site needs its Typst compiler, which isn't committed: run
`mise run typst-wasm` (from the repo root) once per clone and after a Typst
update. It takes a few minutes. Rust changes to `../cli` need `mise run wasm-build` (from the repo root) to
refresh `src/wasm-pkg/`. See `AGENTS.md` for conventions.

## Project structure

```
website/
├── src/
│   ├── pages/          # Astro routes
│   ├── content/
│   │   ├── modules/    # module MDX (content collection)
│   │   ├── lessons/    # lesson MDX (content collection)
│   │   ├── talks/      # talk MDX (content collection)
│   │   └── news/       # news markdown (content collection)
│   ├── components/     # Astro and Svelte components
│   ├── layouts/        # page layouts (Base, Page, Module, Lesson, News)
│   ├── decks/          # Reveal.js slide decks (astromotion)
│   ├── lib/            # shared utilities and Svelte stores
│   ├── styles/         # global CSS
│   ├── typst-pkg/      # the Typst compiler, built from ../typst-wasm (not committed)
│   └── wasm-pkg/       # committed wasm-bindgen output built from ../cli
├── public/             # static assets (images, PDFs, CNAME)
├── scripts/            # build-time and authoring scripts (run with node)
└── package.json
```

## About LLMs Unplugged

LLMs Unplugged helps educators and learners understand large language models
through hands-on activities. You count word patterns in a text, record them as
tally marks or paper cutouts, then roll dice to generate new text --- building a
language model from scratch and seeing exactly how AI text generation works.
It's part of the [ANU School of Cybernetics](https://cybernetics.anu.edu.au)
Cybernetic Studio.

## Licence

Website source © Ben Swift, MIT (see [LICENSE](./LICENSE)).

Published PDF materials (worksheets, booklets, cutouts) CC BY-SA 4.0.
