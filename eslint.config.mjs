import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

const BROWSER_ISOLATION_PATTERNS = [
  {
    group: [
      "@powerrack/storage",
      "@powerrack/storage/*",
      "@powerrack/build",
      "@powerrack/build/*",
      "better-sqlite3",
      "better-sqlite3/*",
      "sharp",
      "sharp/*",
      "node:*",
      "crypto",
      "fs",
      "fs/*",
      "path",
      "os",
      "child_process",
      "worker_threads",
      "stream",
      "http",
      "https",
      "net",
      "tls",
      "zlib",
    ],
    message:
      "Browser/pure packages (packages/rack-core, packages/catalog, apps/site) must not import server-only storage/build/native or Node.js built-in modules.",
  },
];

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "apps/site/**",
      "artifacts/**",
      "workspace-data/**",
      "docs/**",
      ".fleet/**",
      ".codegraph/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/dot-notation": ["error", { allowIndexSignaturePropertyAccess: true }],
      "@typescript-eslint/no-import-type-side-effects": "error",
    },
  },
  {
    files: ["packages/rack-core/src/**/*.ts", "packages/catalog/src/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: BROWSER_ISOLATION_PATTERNS,
        },
      ],
    },
  },
  {
    files: ["**/*.mjs", "**/*.cjs", "**/*.js"],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: {
      globals: globals.node,
    },
  },
);
