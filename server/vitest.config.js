import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.js'],
    // Tests never call real external services. These values also prevent a
    // developer's local .env from enabling real email/LLM traffic during runs
    // (dotenv does not override already-set variables).
    env: {
      NODE_ENV: 'test',
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ||
        'postgresql://tokenpilot:CHANGE_ME@127.0.0.1:5432/tokenpilot_test',
      LLM_API_KEY: '',
      RESEND_API_KEY: '',
      LEAD_NOTIFICATION_TO: '',
    },
    restoreMocks: true,
    // CG/OG rendering and DB-backed tests can exceed Vitest's 5 s default on
    // slow or concurrent runners; keep generous explicit timeouts.
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
});
