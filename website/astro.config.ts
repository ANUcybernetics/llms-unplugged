import fs from "node:fs";
import { defineConfig, fontProviders } from "astro/config";
import sitemap from "@astrojs/sitemap";
import svelte from "@astrojs/svelte";
import universityTheme from "astro-theme-university";
import * as astromotion from "astromotion";
import { DECK_REDIRECTS } from "./src/lib/deckRedirects";
import plausible from "./src/plausible";

// Paths of unlisted (`listed: false`) modules and lessons, so the sitemap can
// skip them. The config runs before the content layer exists, so this scans
// the frontmatter directly.
function unlistedContentPaths(): string[] {
  const collections = ["modules", "lessons", "talks"];
  return collections.flatMap((collection) =>
    fs
      .globSync(`**/*.mdx`, { cwd: `src/content/${collection}` })
      .filter((file) =>
        /^listed:\s*false/m.test(fs.readFileSync(`src/content/${collection}/${file}`, "utf-8")),
      )
      .toSorted()
      .map((file) => `/${collection}/${file.replace(/\.mdx$/, "")}/`),
  );
}

const unlistedPaths = unlistedContentPaths();

export default defineConfig({
  site: "https://www.llmsunplugged.org",
  // Pages build as directories, so every route URL ends in a slash. Declaring
  // it keeps internal links honest: the dev server rejects the slash-less form,
  // so a hardcoded "/lessons/training" can't quietly reintroduce the 301 hop
  // that GitHub Pages serves for it.
  trailingSlash: "always",
  vite: {
    // The typst.ts runtime loads its own wasm and pulls in many internal ESM
    // modules; letting Vite's dev dep-optimizer pre-bundle it stalls the tools
    // page at "Loading compiler...". Serving it unbundled in dev sidesteps that
    // (production builds don't use the optimizer and bundle it normally).
    optimizeDeps: {
      exclude: [
        "@myriaddreamin/typst.ts",
        "@myriaddreamin/typst-ts-web-compiler",
        "@myriaddreamin/typst-ts-renderer",
      ],
    },
  },
  compressHTML: true,
  redirects: {
    // The July 2026 restructure renamed the per-activity pages from "lessons"
    // to "modules" (a lesson is now a deck-backed workshop journey built from
    // modules). Slugs are unchanged; every old /lessons/<slug>/ URL redirects
    // to its /modules/<slug>/ counterpart.
    "/lessons/agentic-ai/": "/modules/agentic-ai/",
    "/lessons/beam-search/": "/modules/beam-search/",
    "/lessons/generation/": "/modules/generation/",
    "/lessons/in-context-memory/": "/modules/in-context-learning/",
    "/lessons/induction-heads/": "/modules/in-context-learning/",
    "/lessons/lora/": "/modules/fine-tuning/",
    "/lessons/more-context/": "/modules/more-context/",
    "/lessons/pretrained-generation/": "/modules/pretrained-generation/",
    "/lessons/rlhf/": "/modules/rlhf/",
    "/lessons/sampling/": "/modules/sampling/",
    "/lessons/sycophancy/": "/modules/sycophancy/",
    "/lessons/synthetic-data/": "/modules/synthetic-data/",
    "/lessons/training/": "/modules/training/",
    "/lessons/weighted-randomness/": "/modules/generation/",
    "/lessons/word-embeddings/": "/modules/word-embeddings/",
    // module renamed from "Agentic tool use" (June 2026)
    "/lessons/agentic-tool-use/": "/modules/agentic-ai/",
    // In-context Memory and Induction Heads merged into one module; LoRA is
    // now Fine-tuning and LoRA.
    "/modules/in-context-memory/": "/modules/in-context-learning/",
    "/modules/induction-heads/": "/modules/in-context-learning/",
    "/modules/lora/": "/modules/fine-tuning/",
    // Weighted Randomness dropped: Generation teaches the same sampling.
    "/modules/weighted-randomness/": "/modules/generation/",
    // The workshop-formats page was superseded by the lessons index (its
    // "Going deeper" format seeds task-131).
    "/workshops/": "/lessons/",
    // Routes from the eleventy site (live November 2025 to May 2026, the era
    // of the first teacher workshops) and the audience pages dropped in the
    // May 2026 blurbs consolidation. These were shared around; keep them alive.
    // (/educators/ is a page again as of August 2026.)
    "/parents/": "/try-it/",
    "/professionals/": "/lessons/my-first-language-model/",
    "/instructor-notes/": "/lessons/",
    "/widgets/": "/modules/",
    "/lessons/basic-training/": "/modules/training/",
    "/lessons/basic-generation/": "/modules/generation/",
    "/lessons/trigram-model/": "/modules/more-context/",
    "/lessons/context-columns/": "/modules/more-context/",
    // June 2026: trigram became More Context; intro's icebreakers moved into
    // Training's instructor notes.
    "/lessons/trigram/": "/modules/more-context/",
    "/lessons/intro/": "/modules/training/",
    "/topics/": "/modules/",
    "/topics/fundamentals/": "/modules/#fundamentals",
    "/topics/scaling-up/": "/modules/#scaling-up",
    "/topics/controlling-output/": "/modules/#shaping-behaviour",
    "/topics/how-models-understand/": "/modules/#looking-inside",
    "/topics/adaptation-and-data/": "/modules/#shaping-behaviour",
    "/slides/studio-workshop-2h/": "/decks/my-first-language-model-2h/",
    // The ACE 2026 talk deck moved to benswift.me (June 2026).
    "/decks/ace-26/": "https://benswift.me/decks/llms-unplugged-ace-2026/",
    // A one-off grid workshop deck, deleted after the event.
    "/decks/cer/": "/lessons/my-first-language-model/",
    // The ledger lesson became the main How AI writes stories (November 2026);
    // the cutouts lesson took the -cutouts slug. Old deck URLs are in
    // src/lib/deckRedirects.ts, which keeps their query strings.
    "/lessons/how-ai-writes-stories-ledger/": "/lessons/how-ai-writes-stories/",
  },
  fonts: [
    {
      name: "Libertinus Serif",
      cssVariable: "--font-libertinus-serif",
      provider: fontProviders.google(),
      weights: ["400", "700"],
      styles: ["normal"],
      fallbacks: ["serif"],
    },
  ],
  integrations: [
    svelte(),
    astromotion.astromotion({
      theme: "./src/decks/theme.css",
      favicon: "/favicon.svg",
      head: "./src/components/DeckHeadExtra.astro",
    }),
    universityTheme({
      name: "LLMs Unplugged",
      // CITATION.cff sits at the repo root, one level above the Astro project
      citation: "../CITATION.cff",
      llmsTxt: true,
      // ANU brand palette from the branding package — loads the gold palette
      // and the --anu-* aliases that the site's own CSS (deck theme, widgets,
      // components) references, on every page including decks.
      brandCss: "astro-theme-anu/anu.css",
      // The axe/JSDOM accessibility scan adds ~8 min to a build, so keep it out
      // of the every-push deploy. It runs opt-in via CHECK_A11Y=true — in the
      // weekly a11y-audit workflow and locally via `pnpm run build:a11y`.
      checkA11y: process.env.CHECK_A11Y === "true",
      // The site registers astromotion itself, ahead of the theme: its
      // build:done hook copies the deck assets, which the theme's link check
      // needs in dist. `decks` puts the decks in the llms outputs.
      decks: { astromotion },
      // Deck plugins run through the theme's markdown processor; the plain
      // mdx() the theme auto-registers inherits them.
      extraRemarkPlugins: astromotion.deckRemarkPlugins,
    }),
    sitemap({
      // Decks are interactive Reveal.js presentations, not indexable pages;
      // unlisted modules/lessons are reachable only via direct links.
      filter: (page) =>
        !page.includes("/decks/") &&
        !page.includes("/talks/") &&
        !unlistedPaths.some((p) => page.endsWith(p)),
    }),
    plausible("llmsunplugged.org"),
    {
      name: "deck-redirects",
      hooks: {
        "astro:config:setup": ({ injectRoute }) => {
          for (const pattern of Object.keys(DECK_REDIRECTS)) {
            injectRoute({ pattern, entrypoint: "./src/components/DeckRedirect.astro" });
          }
        },
      },
    },
  ],
});
