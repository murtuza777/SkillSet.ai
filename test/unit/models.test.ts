import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

import files from '@/world/models.json';

// Browsers keep the models for a year. A changed file under an old address would never arrive.
it.each(Object.entries(files))('%s has the address of its newest version', (name, address) => {
  const now = createHash('sha256').update(readFileSync(new URL(`../../public/models/${name}`, import.meta.url))).digest('hex').slice(0, 10);
  expect(address).toBe(`/models/${name}?v=${now}`);
});
