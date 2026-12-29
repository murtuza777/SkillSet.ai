import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    cloudflareTest(async () => ({
      remoteBindings: false,
      main: './dev/offline-worker.ts',
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: {
        bindings: {
          JWT_SECRET: 'test-secret',
          AUTH_RATE_LIMIT_MAX_REQUESTS: '1000',
          TEST_MIGRATIONS: await readD1Migrations('./d1/migrations'),
        },
      },
    })),
  ],
  test: { include: ['test/**/*.test.ts'], setupFiles: ['./test/setup.ts'] },
});
