import { defineConfig } from 'vitest/config';

// Windows: VS Code may open the folder as "d:\" while Vitest uses "D:/"; one spelling avoids loading Vitest twice.
const root = process.cwd().replace(/^[a-z]:/, (drive) => drive.toUpperCase());

export default defineConfig({
  root,
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Valid values for every variable, so config/env.ts passes without a .env file.
    env: {
      NODE_ENV: 'test',
      PORT: '4000',
      MONGODB_URI: 'mongodb://127.0.0.1:27017/boardly-test',
      CLIENT_URL: 'http://localhost:5173',
      JWT_ACCESS_SECRET: 'test-access-secret-at-least-32-characters',
      JWT_ACCESS_EXPIRES_IN: '15m',
      TOKEN_HASH_SECRET: 'test-token-hash-secret-at-least-32-chars',
      EMAIL_TRANSPORT: 'console',
      EMAIL_FROM: 'Boardly <no-reply@boardly.app>',
      ADMIN_NAME: 'Boardly Admin',
      ADMIN_EMAIL: 'admin@boardly.app',
    },
  },
});
