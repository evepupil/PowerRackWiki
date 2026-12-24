import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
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
              ],
              message: "apps/site must not import server-only storage, build, or native binary modules.",
            },
          ],
        },
      ],
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);

export default eslintConfig;
