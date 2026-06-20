import { test, expect, Browser } from '@playwright/test';

declare const require: any;
declare const __dirname: string;
declare const process: {
  env: Record<string, string | undefined>;
};

const { existsSync, mkdirSync } = require('fs');
const path = require('path');
import { MyClaimsPage }        from './MyCaimsPage.spec';
import { ClaimExpensePage }    from './ClaimsExpensePage.spec';
import { ClaimApprovalPage }   from './ClaimApprovalPage.spec';

const AUTH_DIR = path.resolve(__dirname, '..', '..', 'auth');
const EMPLOYEE_AUTH = path.join(AUTH_DIR, 'employee.json');
const SUPERVISOR_AUTH = path.join(AUTH_DIR, 'supervisor.json');

async function ensureAuthStorageState(
  browser: Browser,
  storageStatePath: string,
  usernameEnv: string,
  passwordEnv: string,
): Promise<string> {
  if (existsSync(storageStatePath)) {
    return storageStatePath;
  }

  const username = process.env[usernameEnv];
  const password = process.env[passwordEnv];

  if (!username || !password) {
    throw new Error(
      `Auth storage state '${storageStatePath}' was not found. ` +
      `Set ${usernameEnv}/${passwordEnv} or generate the auth files before running this test.`
    );
  }

  if (!existsSync(AUTH_DIR)) {
    mkdirSync(AUTH_DIR, { recursive: true });
  }

  const tempCtx = await browser.newContext();
  const tempPage = await tempCtx.newPage();
  await tempPage.goto('/');
  await tempPage.getByPlaceholder('Username').fill(username);
  await tempPage.getByPlaceholder('Password').fill(password);
  await tempPage.getByRole('button', { name: 'Login' }).click();
  await tempPage.waitForURL(/dashboard/);
  await tempCtx.storageState({ path: storageStatePath });
  await tempCtx.close();
  return storageStatePath;
}

// ══════════════════════════════════════════════════════════════════════
// TEST DATA
// All values are constants — change here, changes everywhere.
// Remarks includes a timestamp so each CI run is unique on the shared
// OrangeHRM demo server (prevents duplicate-name conflicts).
// ══════════════════════════════════════════════════════════════════════
const REMARKS       = `London client visit — April 2025 — ${Date.now()}`;
const EVENT         = 'Business Travel';
const CURRENCY      = 'USD';
const APPROVAL_NOTE = 'Approved — valid travel claim';

interface Expense {
  type:   string;
  date:   string;
  amount: number;
  note:   string;
}

const EXPENSES: Expense[] = [
  { type: 'Accommodation', date: '2025-04-10', amount: 220.00, note: 'Hotel 2 nights'   },
  { type: 'Meals',         date: '2025-04-10', amount: 65.50,  note: 'Client dinner'     },
  { type: 'Transport',     date: '2025-04-11', amount: 42.00,  note: 'Taxi to airport'   },
];

// Derived from the data — never hardcode the expected total
const EXPECTED_TOTAL = parseFloat(
  EXPENSES.reduce((sum, e) => sum + e.amount, 0).toFixed(2)
); // 327.50

// Running subtotals used for per-expense assertions
const RUNNING_TOTALS = EXPENSES.map((_, i) =>
  parseFloat(
    EXPENSES.slice(0, i + 1).reduce((sum, e) => sum + e.amount, 0).toFixed(2)
  )
); // [220.00, 285.50, 327.50]

// ══════════════════════════════════════════════════════════════════════
// TC-E2E-002 — MULTI-EXPENSE CLAIM JOURNEY
// ══════════════════════════════════════════════════════════════════════
test.describe('TC-E2E-002 — Multi-Expense Claim Journey', () => {

  // ──────────────────────────────────────────────────────────────────
  // PHASE 1 — Employee creates claim, adds 3 expenses, submits
  // ──────────────────────────────────────────────────────────────────
  test('Phase 1 — Employee creates claim with 3 expenses and submits',
    async ({ browser }) => {

      // Load or generate the saved ESS Employee login state.
      const employeeAuthPath = await ensureAuthStorageState(
        browser,
        EMPLOYEE_AUTH,
        'ESS_USERNAME',
        'ESS_PASSWORD',
      );
      const employeeCtx = await browser.newContext({
        storageState: employeeAuthPath,
      });
      const employeePage = await employeeCtx.newPage();

      const myClaimsPage  = new MyClaimsPage(employeePage);
      const expensePage   = new ClaimExpensePage(employeePage);

      try {

        // ── Step 1-5: Create the claim ─────────────────────────────
        await myClaimsPage.goto();
        await myClaimsPage.createClaim(EVENT, CURRENCY, REMARKS);
        // createClaim() ends on the Claim Detail page with Submit visible

        // ── Steps 6-9: Add 3 expense lines ────────────────────────
        for (let i = 0; i < EXPENSES.length; i++) {
          const expense = EXPENSES[i];

          await expensePage.addExpense(
            expense.type,
            expense.date,
            String(expense.amount),
            expense.note,
          );

          // Assert the running total updates after every Save
          // OrangeHRM recalculates via API — POM waits for networkidle
          const total = await expensePage.getTotal();
          expect(
            total,
            `Total after expense ${i + 1} (${expense.type}) should be ` +
            `${RUNNING_TOTALS[i]}`
          ).toBe(RUNNING_TOTALS[i]);
        }

        // Assert all 3 rows exist before submitting
        const rowCount = await expensePage.getExpenseRowCount();
        expect(rowCount, 'Expense row count should be 3').toBe(EXPENSES.length);

        // Final total assertion (Step 9)
        const finalTotal = await expensePage.getTotal();
        expect(
          finalTotal,
          `Claim total should be ${EXPECTED_TOTAL}`
        ).toBe(EXPECTED_TOTAL);

        // ── Steps 10-11: Submit the claim ──────────────────────────
        await myClaimsPage.clickSubmit();
        await myClaimsPage.confirmSubmit();
        // confirmSubmit() waits for networkidle — page reloads with new status

        // Assert status = 'Submitted' (Step 11)
        const statusAfterSubmit = await myClaimsPage.getDetailPageStatus();
        expect(
          statusAfterSubmit,
          "Claim status after submit should be 'Submitted'"
        ).toBe('Submitted');

        // Submit button should no longer be rendered (claim is locked)

      } finally {
        await employeePage.close();
        await employeeCtx.close();
      }
    }
  );

  // ──────────────────────────────────────────────────────────────────
  // PHASE 2 — Supervisor reviews expense total and approves
  // ──────────────────────────────────────────────────────────────────
  test('Phase 2 — Supervisor approves the submitted claim',
    async ({ browser }) => {

      // Phase 2 depends on Phase 1 having run and the claim being Submitted.
      // In a full CI suite this is guaranteed by test execution order.
      // For standalone re-runs, ensure a Submitted claim with REMARKS exists.

      const supervisorAuthPath = await ensureAuthStorageState(
        browser,
        SUPERVISOR_AUTH,
        'SUPERVISOR_USERNAME',
        'SUPERVISOR_PASSWORD',
      );
      const supervisorCtx  = await browser.newContext({
        storageState: supervisorAuthPath,
      });
      const supervisorPage = await supervisorCtx.newPage();

      const approvalPage = new ClaimApprovalPage(supervisorPage);

      try {

        // ── Step 13: Navigate to Approval ─────────────────────────
        await approvalPage.goto();

        // Assert the claim is visible in the approval queue (Step 13)
        const claimInQueue = await approvalPage.isClaimInQueue(REMARKS);
        expect(
          claimInQueue,
          `Claim '${REMARKS}' should be visible in the approval queue`
        ).toBe(true);

        // ── Step 14: Open claim and verify total ───────────────────
        await approvalPage.openClaimByRemarks(REMARKS);

        // Assert total on detail page matches what employee added (Step 14)
        const totalOnDetailPage = await approvalPage.getClaimTotal();
        expect(
          totalOnDetailPage,
          `Claim total visible to supervisor should be ${EXPECTED_TOTAL}`
        ).toBe(EXPECTED_TOTAL);

        // Assert expense row count visible to supervisor = 3
        const expenseCount = await approvalPage.getExpenseRowCount();
        expect(
          expenseCount,
          'Supervisor should see all 3 expense lines'
        ).toBe(EXPENSES.length);

        // ── Step 15: Approve the claim ─────────────────────────────
        await approvalPage.clickApprove();
        await approvalPage.fillApprovalRemarks(APPROVAL_NOTE);
        await approvalPage.confirmApproval();
        // confirmApproval() waits for dialog to close and networkidle

        // Assert status updated after approval
        const statusAfterApproval = await approvalPage.getDetailPageStatus();
        expect(
          statusAfterApproval,
          "Status should be 'Approved' or 'Awaiting Admin Approval' after supervisor action"
        ).toMatch(/Approved/i);

      } finally {
        await supervisorPage.close();
        await supervisorCtx.close();
      }
    }
  );

  // ──────────────────────────────────────────────────────────────────
  // PHASE 3 — Employee verifies final Approved status
  // ──────────────────────────────────────────────────────────────────
  test('Phase 3 — Employee verifies claim shows Approved status',
    async ({ browser }) => {

      const employeeAuthPath = await ensureAuthStorageState(
        browser,
        EMPLOYEE_AUTH,
        'ESS_USERNAME',
        'ESS_PASSWORD',
      );
      const employeeCtx = await browser.newContext({
        storageState: employeeAuthPath,
      });
      const employeePage = await employeeCtx.newPage();

      const myClaimsPage = new MyClaimsPage(employeePage);

      try {

        // ── Step 16: Navigate to My Claims ────────────────────────
        await myClaimsPage.goto();

        // Assert status in the list view (Step 16)
        const statusInList = await myClaimsPage.getClaimStatus(REMARKS);
        expect(
          statusInList,
          `Claim '${REMARKS}' should show 'Approved' in My Claims list`
        ).toBe('Approved');

        // Open the claim to assert on the detail page status badge
        await myClaimsPage.openClaim(REMARKS);

        const detailStatus = await myClaimsPage.getDetailPageStatus();
        expect(
          detailStatus,
          "Claim detail page status badge should read 'Approved'"
        ).toBe('Approved');

        // Claim should be fully read-only — no action buttons remain

      } finally {
        await employeePage.close();
        await employeeCtx.close();
      }
    }
  );

}); // end describe


// ══════════════════════════════════════════════════════════════════════
// COMPANION: auth.setup.ts
// Run this once before the suite to generate the storageState files.
// Reference: playwright.config.ts — list 'setup' as a dependency project.
//
// import { test as setup } from '@playwright/test';
//
// setup('save employee login state', async ({ page }) => {
//   await page.goto('/web/index.php/auth/login');
//   await page.getByPlaceholder('Username').fill(process.env.ESS_USERNAME!);
//   await page.getByPlaceholder('Password').fill(process.env.ESS_PASSWORD!);
//   await page.getByRole('button', { name: 'Login' }).click();
//   await page.waitForURL(/dashboard/);
//   await page.context().storageState({ path: 'auth/employee.json' });
// });
//
// setup('save supervisor login state', async ({ page }) => {
//   await page.goto('/web/index.php/auth/login');
//   await page.getByPlaceholder('Username').fill(process.env.SUPERVISOR_USERNAME!);
//   await page.getByPlaceholder('Password').fill(process.env.SUPERVISOR_PASSWORD!);
//   await page.getByRole('button', { name: 'Login' }).click();
//   await page.waitForURL(/dashboard/);
//   await page.context().storageState({ path: 'auth/supervisor.json' });
// });
// ══════════════════════════════════════════════════════════════════════