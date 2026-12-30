import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const config = [{ ignores: [".next/**", ".next-owner/**", "next-env.d.ts", "playwright-report/**", "test-results/**"] }, ...nextVitals, ...nextTypescript, { rules: { "@typescript-eslint/no-explicit-any": "error" } }];

export default config;
