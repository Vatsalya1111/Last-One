import { defineConfig } from 'vitest/config';

// Headless tests for the game rules. jsdom supplies window/localStorage;
// audio and speech are absent there, and the code already treats that as "off".
export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts'],
    restoreMocks: true,
  },
});
