import { describe, expect, it } from "vitest";
import { globSync } from "node:fs";
import { basename } from "node:path";
import { HERO_IMAGE_ALTS, SITE_CARD_ALT } from "../src/lib/hero-image-alts";
import { heroImageAlt, moduleHeroImageAlt } from "../src/lib/hero-images";

const heroFiles = globSync("src/assets/images/hero-*.avif").map((f) => basename(f, ".avif"));
const alts = Object.entries(HERO_IMAGE_ALTS);

describe("hero image alt text", () => {
  it("finds the hero images", () => {
    expect(heroFiles.length).toBeGreaterThan(0);
  });

  it("has an alt for every hero-*.avif", () => {
    expect(heroFiles.filter((f) => !(f in HERO_IMAGE_ALTS))).toEqual([]);
  });

  it("has no alt for a missing file", () => {
    expect(Object.keys(HERO_IMAGE_ALTS).filter((k) => !heroFiles.includes(k))).toEqual([]);
  });

  it.each([...alts, ["site card", SITE_CARD_ALT] as const])(
    "%s alt is a short description",
    (_name, alt) => {
      expect(alt.length).toBeGreaterThan(0);
      expect(alt.length).toBeLessThanOrEqual(125);
      expect(alt).not.toMatch(/\.$/);
      expect(alt).not.toMatch(/^(an? )?(image|picture) of/i);
    },
  );

  it("looks alts up by slug and by module", () => {
    expect(heroImageAlt("hero-intro")).toBe(HERO_IMAGE_ALTS["hero-intro"]);
    expect(moduleHeroImageAlt("training")).toBe(HERO_IMAGE_ALTS["hero-grid-training"]);
  });
});
