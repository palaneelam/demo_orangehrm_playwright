import {test, expect} from '@playwright/test';
test('OrangeHRM login page loads correctly', async ({ page }) => {
  // Navigate to the OrangeHRM demo login page.
  await page.goto('https://opensource-demo.orangehrmlive.com/web/index.php/auth/login');
  //Verify the page loaded
  await expect(page).toHaveTitle(/OrangeHRM/);
  // Verify the login form is visible
  await expect(page.getByPlaceholder('Username')).toBeVisible();
    await expect(page.getByPlaceholder('Password')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Login' })).toBeVisible();
    console.log('Setup verification test passed: OrangeHRM login page loaded successfully.');
});