import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.js'],
    env: {
      NODE_ENV: 'test',
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ||
        'mysql://tokenpilot:CHANGE_ME@127.0.0.1:3306/tokenpilot_test',
    },
    restoreMocks: true,
  },
});
