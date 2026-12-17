import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // All color math goes through src/lib/color. Nothing else may import culori.
    files: ["src/**/*.{ts,tsx}", "e2e/**/*.ts"],
    ignores: ["src/lib/color/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "culori",
              message: "Import color functions from '@/lib/color' instead.",
            },
          ],
          patterns: [
            {
              group: ["culori/*"],
              message: "Import color functions from '@/lib/color' instead.",
            },
          ],
        },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    ".scratch/**",
    "playwright-report/**",
    "test-results/**",
    "public/sw.js",
  ]),
]);

export default eslintConfig;
