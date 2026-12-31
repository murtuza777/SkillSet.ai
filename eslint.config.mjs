import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  // The art is made of small ready-to-serve WebP files, so next/image has nothing to do.
  { rules: { '@next/next/no-img-element': 'off' } },
  globalIgnores(['.claude/**', '.next/**', 'out/**', '.wrangler/**', 'docs/**', 'private/**', 'dev/art/**', 'next-env.d.ts']),
]);
