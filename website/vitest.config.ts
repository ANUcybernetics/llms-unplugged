import { defineConfig } from "vitest/config";
import { svelte } from "@sveltejs/vite-plugin-svelte";

export default defineConfig({
  plugins: [svelte({ configFile: false })],
  test: {
    environment: "jsdom",
    include: ["test/**/*.test.ts"],
  },
});
