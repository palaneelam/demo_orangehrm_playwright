import { test, expect } from '@playwright/test';

// OrangeHRM PIM module - employee list tests
// URL: https://opensource-demo.orangehrmlive.com/web/index.php/pim/viewEmployeeList
// Requires: logged in as Admin
// Admin credentials: Admin / admin123

test.describe('OrangeHRM PIM Employee List', () => {
  test.beforeEach(async ({ page }) => {
    // Log in before each test
    await page.goto('https://opensource-demo.orangehrmlive.com/web/index.php/auth/login');
    await page.getByPlaceholder('Username').fill('Admin');
    await page.getByPlaceholder('Password').fill('admin123');
    await page.getByRole('button', { name: 'Login' }).click();

    // Navigate to the employee list page
    await page.goto('https://opensource-demo.orangehrmlive.com/web/index.php/pim/viewEmployeeList');
    await expect(page.getByRole('heading', { name: 'Employee Information' })).toBeVisible();
  });

  // Test: Employee list page loads and displays employee table
  test('Employee list page displays employee table', async ({ page }) => {
    await page.getByPlaceholder('Type for hints...').fill('Admin');
    await page.getByRole('button', { name: 'Search' }).click();
    await expect(page.getByRole('row', { name: /Admin/ })).toBeVisible();
  });

  // Test: Search with non-existent employee name shows 'No Records Found' message
  test('Search with non-existent employee name shows no records message', async ({ page }) => {
    await page.getByPlaceholder('Type for hints...').fill('NonExistentEmployee');
    await page.getByRole('button', { name: 'Search' }).click();
    await expect(page.getByText('No Records Found')).toBeVisible();
  });

  // Test: Reset button clears search input and shows full employee list
  test('Reset button clears search and shows full employee list', async ({ page }) => {
    await page.getByPlaceholder('Type for hints...').fill('Admin');
    await page.getByRole('button', { name: 'Search' }).click();
    await page.getByRole('button', { name: 'Reset' }).click();
    await expect(page.getByPlaceholder('Type for hints...')).toHaveValue('');
    await expect(page.getByRole('row', { name: /Admin/ })).toBeVisible();
  });

  // Test: Click Add button navigates to Add Employee page
  test('Click Add button navigates to Add Employee page', async ({ page }) => {
    await page.getByRole('button', { name: 'Add' }).click();
    await expect(page).toHaveURL(/addEmployee/);
    await expect(page.getByRole('heading', { name: 'Add Employee' })).toBeVisible();
  });
});
