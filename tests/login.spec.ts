import {test, expect} from '@playwright/test';
// OrangeHRM Login Page Tests
// URL: https://opensource-demo.orangehrmlive.com/web/index.php/auth/login
// Credentials: Username: Admin, Password: admin123
// Test: Admin logs in with correct credentials and is redirected to the dashboard page
test('Admin can log in with correct credentials', async ({ page }) => {
    // Navigate to the OrangeHRM demo login page.
    await page.goto('https://opensource-demo.orangehrmlive.com/web/index.php/auth/login');
    // Fill in the username and password fields with correct credentials.
    await page.getByPlaceholder('Username').fill('Admin');
    await page.getByPlaceholder('Password').fill('admin123');
    // Click the login button.
    await page.getByRole('button', { name: 'Login' }).click();
    // Verify the correct page URL after successful login.
    await expect(page).toHaveURL(/.*\/web\/index\.php\/dashboard\/index/);
    // Verify that the correct page heading is visible.
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    // Verify that no error messages are shown after successful login.
    await expect(page.getByRole('alert')).toHaveCount(0);
    console.log('Admin login test passed: Successfully logged in, dashboard displayed, and no error alert shown.');
});


// Test: Login with wrong password shows 'Invalid credentials' error message
test('Login with wrong password shows error message', async ({ page }) => {
    // Navigate to the OrangeHRM demo login page.
    await page.goto('https://opensource-demo.orangehrmlive.com/web/index.php/auth/login');
    // Fill in the username and password fields with incorrect credentials.
    await page.getByPlaceholder('Username').fill('Admin');
    await page.getByPlaceholder('Password').fill('wrongpass');
    // Click the login button.
    await page.getByRole('button', { name: 'Login' }).click();
    // Verify that the user sees the 'Invalid credentials' error message.
    await expect(page.getByRole('alert')).toHaveText(/Invalid credentials/);
    console.log('Wrong password test passed: Error message displayed for invalid credentials.');
});

// Test: Login with empty fields shows 'Required' error messages