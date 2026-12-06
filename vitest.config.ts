import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      /*
       * astro:content is a virtual module that only resolves inside the
       * Astro runtime; point it at a stub so files that import it can be
       * unit-tested under Vitest.
       */
      "astro:content": fileURLToPath(
        new URL("src/__mocks__/astro-content.ts", import.meta.url)
      ),
    },
  },
  test: {
    clearMocks: true,
    environment: "happy-dom",
    exclude: [...configDefaults.exclude, "e2e/**", ".claude/**"],
    coverage: {
      provider: "v8",
      include: ["src/lib/**/*.ts"],
      reporter: ["text", "html"],
      thresholds: {
        lines: 100,
        functions: 100,
        branches: 100,
        statements: 100,
      },
    },
  },
});
