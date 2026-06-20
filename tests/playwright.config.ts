import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  use: {
    // Set OrangeHRM demo as the base URL to shorten URL calls in the tests.
    baseURL: 'https://opensource-demo.orangehrmlive.com/web/index.php/auth/login',
    // Take screenshot when a test fails.
    screenshot: 'only-on-failure',
    // Record video on failure.
    video: 'retain-on-failure',
    // Show browser (change to false for headless)
    headless: false,
  },
  reporter: 'html',
});