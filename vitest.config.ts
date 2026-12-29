import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const root = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  test: {
    projects: [
      {
        resolve: { alias: { '@': root } },
        test: { name: 'game', include: ['test/unit/**/*.test.ts'] },
      },
      {
        plugins: [
          cloudflareTest(async () => ({
            remoteBindings: false,
            main: './dev/fake-worker.ts',
            wrangler: { configPath: './wrangler.jsonc' },
            miniflare: { bindings: { TEST_MIGRATIONS: await readD1Migrations('./d1/migrations') } },
          })),
        ],
        test: { name: 'server', include: ['test/server/**/*.test.ts'], setupFiles: ['./test/server/setup.ts'] },
      },
    ],
  },
});
