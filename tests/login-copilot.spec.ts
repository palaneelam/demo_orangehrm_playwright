import {test, expect} from '@playwright/test';
// Test: admin logs into OrangeHRM demo with correct credentials
// and is redirected to the dashboard pae
// Press ENTER here and wait 1-2 seconds for Copilot to suggestion
// Then press TAB to accept the suggestion and complete the test code
test('Admin can log in with correct credentials', async ({ page }) => {
  // Navigate to the OrangeHRM demo login page.
  await page.goto('https://opensource-demo.orangehrmlive.com/web/index.php/auth/login');
    // Fill in the username and password fields with correct credentials.
    await page.getByPlaceholder('Username').fill('Admin');
    await page.getByPlaceholder('Password').fill('admin123');   
    // Click the login button.
    await page.getByRole('button', { name: 'Login' }).click();
    // Verify that the user is redirected to the dashboard page by checking for a unique element on the dashboard.
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    console.log('Admin login test passed: Successfully logged in and redirected to dashboard.');
});