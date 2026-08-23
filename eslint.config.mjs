import convexPlugin from "@convex-dev/eslint-plugin";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: ["node_modules/**", "convex/_generated/**"],
  },
  ...tseslint.configs.recommended,
  ...convexPlugin.configs.recommended,
);
