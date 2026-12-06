import css from "@eslint/css";
import markdown from "@eslint/markdown";

/**
Biome formats and lints the code. ESLint stays only for the two checks Biome
cannot do: Baseline-only CSS and the Markdown rules.
@type {import("eslint").Linter.Config[]}
*/
export default [
  {
    ignores: [
      "dist/",
      ".cloudflare/",
      "coverage/",
      ".astro/",
      ".astro-cache/",
      ".github/",
      ".claude/",
      "test-results/",
      "playwright-report/",
    ],
  },
  {
    files: ["**/*.css"],
    language: "css/css",
    plugins: css.configs.recommended.plugins,
    rules: {
      ...css.configs.recommended.rules,
      "css/no-invalid-properties": ["error", { allowUnknownVariables: true }],
      "css/no-important": "off",
      "css/use-baseline": [
        "error",
        {
          available: "newly",
          allowProperties: ["accent-color", "text-wrap", "user-select"],
          allowSelectors: ["selection"],
        },
      ],
      "css/font-family-fallbacks": "off",
    },
  },
  ...markdown.configs.recommended,
];
