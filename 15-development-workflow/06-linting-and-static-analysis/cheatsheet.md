# Linting and Static Analysis — Cheat Sheet

```js
// eslint.config.js (flat config)
import tseslint from "typescript-eslint";
import prettier from "eslint-config-prettier";
export default tseslint.config(
  ...tseslint.configs.recommendedTypeChecked,
  { languageOptions: { parserOptions: { projectService: true } } },
  { rules: {
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "@typescript-eslint/no-explicit-any": "error",
      eqeqeq: "error",
      "no-restricted-properties": ["error", { object: "process", property: "env", message: "use config.ts" }],
  } },
  prettier,
);
```

```bash
npx prettier --check .          # CI      | npx prettier --write .  # fix
npx eslint . --max-warnings 0   # CI      | npx eslint . --fix
npx tsc --noEmit                # type check
npx biome check --write .       # format + lint in one tool
npx knip                        # unused files, exports, dependencies
```

| tsconfig flag | Catches |
|---|---|
| strict | null/undefined, implicit any, catch unknown, this |
| noUncheckedIndexedAccess | missing keys and indexes |
| noImplicitOverride | accidental overrides |
| noFallthroughCasesInSwitch | missing break |
| exactOptionalPropertyTypes | `undefined` vs missing |

Escape hatches with reasons: `// @ts-expect-error TICKET-123: lib types wrong` · `// eslint-disable-next-line rule -- reason`.
