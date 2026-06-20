import { Page, Locator } from '@playwright/test';

/**
 * Page Object Model for the OrangeHRM My Claims page.
 *
 * Covers three distinct page states:
 *   1. My Claims list  — /web/index.php/claim/viewMyClaims
 *   2. Create Claim form — opens as an overlay/new form after clicking Add
 *   3. Claim Detail page — /web/index.php/claim/viewClaim?id=<n>
 *
 * Role required: ESS Employee
 *
 * IMPORTANT — OrangeHRM dropdown behaviour:
 *   All dropdowns (Event, Currency, Status) are custom OXD Vue components.
 *   They are NOT native <select> elements.
 *   Interaction pattern: click the trigger div → wait for option list → click option.
 *   Never use selectOption() on these elements — it will throw.
 */
export class MyClaimsPage {
  private readonly page: Page;

  // ── My Claims list — search / filter panel ───────────────────────
  /**
   * Event dropdown in the search panel (OXD custom component).
   * This is the FIRST combobox on the list page.
   */
  private readonly filterEventDropdown: Locator;

  /**
   * Status dropdown in the search panel.
   * This is the SECOND combobox on the list page.
   */
  private readonly filterStatusDropdown: Locator;

  /** Date From input in the search panel */
  private readonly filterDateFrom: Locator;

  /** Date To input in the search panel */
  private readonly filterDateTo: Locator;

  /** Search button in the filter panel */
  private readonly searchButton: Locator;

  /** Reset button in the filter panel */
  private readonly resetButton: Locator;

  /** Table body — all rows of submitted/initiated claims */
  private readonly claimsTableBody: Locator;

  /** All data rows inside the claims table */
  private readonly claimsTableRows: Locator;

  // ── My Claims list — actions ─────────────────────────────────────
  /** 'Add' button — top-right of the My Claims list page */
  private readonly addButton: Locator;

  // ── Create Claim form ────────────────────────────────────────────
  /**
   * Event dropdown on the Create Claim form (OXD custom combobox).
   * First combobox rendered when the form is open.
   * Anchor: the 'Event' label inside the create form.
   */
  private readonly createEventDropdown: Locator;

  /**
   * Currency dropdown on the Create Claim form (OXD custom combobox).
   * Second combobox rendered when the form is open.
   * Anchor: the 'Currency' label inside the create form.
   */
  private readonly createCurrencyDropdown: Locator;

  /** Remarks textarea on the Create Claim form */
  private readonly remarksTextarea: Locator;

  /** 'Create' button — submits the Create Claim form */
  private readonly createButton: Locator;

  // ── Claim Detail page ────────────────────────────────────────────
  /** 'Add' button inside the Expense Details section on the detail page */
  private readonly expenseAddButton: Locator;

  /** Table of expense rows on the Claim Detail page */
  private readonly expenseTableRows: Locator;

  /**
   * Total amount displayed at the bottom of the Expense Details section.
   * OrangeHRM renders this as plain text, e.g. '327.50'.
   */
  private readonly claimTotalDisplay: Locator;

  /** 'Submit' button on the Claim Detail page */
  private readonly submitButton: Locator;

  /**
   * 'Ok' / confirm button inside the submission confirmation dialog.
   * OrangeHRM shows a dialog asking the user to confirm before submitting.
   */
  private readonly confirmSubmitButton: Locator;

  /** Status badge / text on the Claim Detail page */
  private readonly claimStatusBadge: Locator;

  /** Success toast notification — appears after create or status change */
  private readonly successToast: Locator;

  // ─────────────────────────────────────────────────────────────────
  constructor(page: Page) {
    this.page = page;

    // ── List page — filter panel ──────────────────────────────────
    this.filterEventDropdown  = page.locator('.oxd-table-filter')
      .locator('.oxd-select-wrapper').nth(0);
    this.filterStatusDropdown = page.locator('.oxd-table-filter')
      .locator('.oxd-select-wrapper').nth(1);
    this.filterDateFrom       = page.locator('.oxd-table-filter')
      .getByPlaceholder('yyyy-dd-mm').nth(0);
    this.filterDateTo         = page.locator('.oxd-table-filter')
      .getByPlaceholder('yyyy-dd-mm').nth(1);
    this.searchButton         = page.getByRole('button', { name: 'Search' });
    this.resetButton          = page.getByRole('button', { name: 'Reset' });
    this.claimsTableBody      = page.locator('.oxd-table-body');
    this.claimsTableRows      = page.locator('.oxd-table-body .oxd-table-row');

    // ── List page — actions ───────────────────────────────────────
    /*
     * OrangeHRM renders two 'Add' buttons when the Expense Details section
     * is visible on the detail page. On the list page only one exists.
     * We scope the Add button to the top-right action bar to stay specific.
     */
    this.addButton = page.locator('.orangehrm-header-container')
      .getByRole('button', { name: 'Add' });

    // ── Create Claim form ─────────────────────────────────────────
    /*
     * XPath anchored to each field's visible label text.
     * This is the most stable strategy for OrangeHRM because:
     *   - Field IDs are dynamically generated by Vue on each render
     *   - nth-child positions break when the form gains a new field
     *   - Label text is stable across OrangeHRM releases
     *
     * The form fields live inside a card/container that is only rendered
     * when the Create form is open — the XPaths will return no results
     * on the list page, which prevents accidental cross-page interactions.
     */
    this.createEventDropdown = page.locator(
      '//label[normalize-space()="Event"]'
      + '/ancestor::div[contains(@class,"oxd-input-group")]'
      + '//div[contains(@class,"oxd-select-wrapper")]'
    );
    this.createCurrencyDropdown = page.locator(
      '//label[normalize-space()="Currency"]'
      + '/ancestor::div[contains(@class,"oxd-input-group")]'
      + '//div[contains(@class,"oxd-select-wrapper")]'
    );
    this.remarksTextarea = page.locator(
      '//label[normalize-space()="Remarks"]'
      + '/ancestor::div[contains(@class,"oxd-input-group")]'
      + '//textarea'
    );
    this.createButton = page.getByRole('button', { name: 'Create' });

    // ── Claim Detail page ─────────────────────────────────────────
    /*
     * The Expense Details section has its own 'Add' button scoped
     * to the expense section header, preventing conflict with the
     * top-level Add button visible on other pages.
     */
    this.expenseAddButton = page.locator(
      '//h6[contains(text(),"Expense Details")]'
      + '/ancestor::div[contains(@class,"orangehrm-card-container")]'
      + '//button[normalize-space()="Add"]'
    );
    this.expenseTableRows = page.locator(
      '//h6[contains(text(),"Expense Details")]'
      + '/ancestor::div[contains(@class,"orangehrm-card-container")]'
      + '//.oxd-table-body .oxd-table-row'
    );

    /*
     * The claim total is rendered as the last cell in the expense table footer,
     * or as a standalone element below the table.
     * We use a broad selector and scope it with a label-based anchor.
     */
    this.claimTotalDisplay = page.locator(
      '//p[normalize-space()="Total"]/following-sibling::p'
    ).last();

    this.submitButton       = page.getByRole('button', { name: 'Submit' });
    this.confirmSubmitButton = page.getByRole('button', { name: 'Ok' });
    this.claimStatusBadge   = page.locator('.oxd-chip');
    this.successToast       = page.locator('.oxd-toast--success');
  }

  // ═══════════════════════════════════════════════════════════════════
  // NAVIGATION
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Navigate directly to the My Claims list page.
   * Waits for the 'My Claims' page heading to confirm the page is loaded.
   */
  async goto(): Promise<void> {
    await this.page.goto('/web/index.php/claim/viewMyClaims');
    await this.page
      .getByRole('heading', { name: 'My Claims' })
      .waitFor({ state: 'visible' });
  }

  // ═══════════════════════════════════════════════════════════════════
  // LIST PAGE — OPEN CREATE FORM
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Click the 'Add' button to open the Create Claim form.
   * Waits for the Remarks textarea to be visible — confirming the form
   * has rendered — before returning, so callers can fill fields immediately.
   */
  async clickAdd(): Promise<void> {
    await this.addButton.click();
    await this.remarksTextarea.waitFor({ state: 'visible' });
  }

  // ═══════════════════════════════════════════════════════════════════
  // CREATE CLAIM FORM — FIELD ACTIONS
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Select an Event from the Event dropdown on the Create Claim form.
   *
   * The Event field is a custom OXD combobox — NOT a native <select>.
   * Interaction: click the trigger → wait for the option list → click the option.
   *
   * @param eventName - The exact visible text of the event to select
   *                    e.g. 'Q1 Staff Training', 'Business Travel'
   */
  async selectEvent(eventName: string): Promise<void> {
    // Click the dropdown trigger to reveal the options panel
    await this.createEventDropdown
      .locator('.oxd-select-text-input')
      .click();

    // Wait for the floating options list to appear in the DOM
    await this.page
      .locator('.oxd-select-dropdown')
      .waitFor({ state: 'visible' });

    // Click the option whose text matches the requested event name
    await this.page
      .locator('.oxd-select-dropdown')
      .getByRole('option', { name: eventName, exact: true })
      .click();

    // Wait for the dropdown to close before returning
    await this.page
      .locator('.oxd-select-dropdown')
      .waitFor({ state: 'hidden' });
  }

  /**
   * Select a Currency from the Currency dropdown on the Create Claim form.
   *
   * Same OXD custom combobox pattern as selectEvent().
   *
   * @param currency - The exact currency label to select, e.g. 'USD', 'GBP', 'EUR'
   */
  async selectCurrency(currency: string): Promise<void> {
    await this.createCurrencyDropdown
      .locator('.oxd-select-text-input')
      .click();

    await this.page
      .locator('.oxd-select-dropdown')
      .waitFor({ state: 'visible' });

    await this.page
      .locator('.oxd-select-dropdown')
      .getByRole('option', { name: currency, exact: true })
      .click();

    await this.page
      .locator('.oxd-select-dropdown')
      .waitFor({ state: 'hidden' });
  }

  /**
   * Clear then fill the Remarks textarea on the Create Claim form.
   * Remarks acts as the claim name / identifier visible in the claims list.
   *
   * @param remarks - The claim remarks / name text
   *                  Tip: include a timestamp suffix to prevent duplicate
   *                  conflicts on the shared OrangeHRM demo server,
   *                  e.g. `London client visit — ${Date.now()}`
   */
  async fillRemarks(remarks: string): Promise<void> {
    await this.remarksTextarea.clear();
    await this.remarksTextarea.fill(remarks);
  }

  /**
   * Click the 'Create' button to submit the Create Claim form.
   * Waits for navigation to the Claim Detail page before returning,
   * confirmed by the presence of the Submit button on the detail page.
   */
  async clickCreate(): Promise<void> {
    await this.createButton.click();
    // OrangeHRM navigates to the Claim Detail page after creation
    await this.submitButton.waitFor({ state: 'visible' });
  }

  /**
   * Complete end-to-end claim creation in a single method call.
   *
   * Flow: clickAdd → selectEvent → selectCurrency → fillRemarks → clickCreate
   *
   * After this method returns, the page is on the Claim Detail page
   * with the Expense Details section ready for expense additions.
   *
   * @param eventName - Exact event name from the Event dropdown
   * @param currency  - Currency code, e.g. 'USD' (defaults to 'USD')
   * @param remarks   - Claim remarks / name — should be unique per run
   */
  async createClaim(
    eventName: string,
    currency: string = 'USD',
    remarks: string
  ): Promise<void> {
    await this.clickAdd();
    await this.selectEvent(eventName);
    await this.selectCurrency(currency);
    await this.fillRemarks(remarks);
    await this.clickCreate();
  }

  // ═══════════════════════════════════════════════════════════════════
  // LIST PAGE — SEARCH / FILTER
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Filter the My Claims table by claim status.
   *
   * Opens the Status dropdown in the search panel, selects the requested
   * status value, then clicks Search and waits for the table to refresh.
   *
   * @param status - One of: 'Initiated', 'Submitted', 'Approved', 'Rejected',
   *                 'Cancelled', or '-- Select --' to clear the filter
   */
  async filterByStatus(status: string): Promise<void> {
    // Open the Status filter dropdown
    await this.filterStatusDropdown
      .locator('.oxd-select-text-input')
      .click();

    await this.page
      .locator('.oxd-select-dropdown')
      .waitFor({ state: 'visible' });

    await this.page
      .locator('.oxd-select-dropdown')
      .getByRole('option', { name: status, exact: true })
      .click();

    await this.page
      .locator('.oxd-select-dropdown')
      .waitFor({ state: 'hidden' });

    // Submit the filter
    await this.searchButton.click();

    // Wait for OrangeHRM's async Vue table refresh to complete
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Click the Reset button to clear all active search/filter values.
   * Waits for the table to reload with unfiltered results.
   */
  async clickReset(): Promise<void> {
    await this.resetButton.click();
    await this.page.waitForLoadState('networkidle');
  }

  // ═══════════════════════════════════════════════════════════════════
  // LIST PAGE — QUERY METHODS
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Return the status text for the first claim whose Remarks column
   * contains the given text.
   *
   * OrangeHRM claim list columns (by nth index in each row):
   *   [0] checkbox  [1] Event  [2] Remarks/Name  [3] Status  [4] Date  [5] Actions
   *
   * This method searches for the claim first to isolate the correct row,
   * then reads the Status cell.
   *
   * @param remarks - The remarks text used when creating the claim
   * @returns Trimmed status string, e.g. 'Initiated', 'Submitted', 'Approved'
   *          or null if the claim is not found in the current view
   */
  async getClaimStatus(remarks: string): Promise<string | null> {
    // Locate the row that contains the remarks text
    const matchingRow = this.claimsTableRows.filter({
      has: this.page.getByText(remarks, { exact: false }),
    }).first();

    // Status is in the 4th data cell (index 3, after the checkbox at index 0)
    const statusCell = matchingRow.locator('.oxd-table-cell').nth(3);
    const statusText = await statusCell.textContent();
    return statusText?.trim() ?? null;
  }

  /**
   * Click on a claim row to open the Claim Detail page.
   * Locates the row by matching the remarks text.
   *
   * @param remarks - The remarks text to identify the claim
   */
  async openClaim(remarks: string): Promise<void> {
    const matchingRow = this.claimsTableRows.filter({
      has: this.page.getByText(remarks, { exact: false }),
    }).first();

    await matchingRow.click();
    await this.submitButton.waitFor({ state: 'visible' });
  }

  // ═══════════════════════════════════════════════════════════════════
  // CLAIM DETAIL PAGE — ACTIONS
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Click the 'Submit' button on the Claim Detail page.
   * This triggers a confirmation dialog — call confirmSubmit() next.
   *
   * NOTE: Submit is only available when the claim has at least one expense
   * and is in 'Initiated' status. The button is not rendered otherwise.
   */
  async clickSubmit(): Promise<void> {
    await this.submitButton.click();
    // Wait for the confirmation dialog to appear
    await this.confirmSubmitButton.waitFor({ state: 'visible' });
  }

  /**
   * Confirm the submission dialog by clicking 'Ok'.
   *
   * After confirmation, OrangeHRM reloads the Claim Detail page with the
   * status updated to 'Submitted'. This method waits for the networkidle
   * state to confirm the reload has completed.
   */
  async confirmSubmit(): Promise<void> {
    await this.confirmSubmitButton.click();
    // Wait for the page to reload and re-render with the new status
    await this.page.waitForLoadState('networkidle');
  }

  // ═══════════════════════════════════════════════════════════════════
  // CLAIM DETAIL PAGE — QUERY METHODS
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Return the claim total amount as a JavaScript number.
   *
   * OrangeHRM displays the total as plain text, e.g. '327.50'.
   * This method strips any non-numeric characters (currency symbols,
   * whitespace) and parses it as a float.
   *
   * @returns The total as a number, e.g. 327.5
   *          Returns 0 if the total element is not found or text is empty.
   */
  async getClaimTotal(): Promise<number> {
    // Ensure the total element is present before reading
    await this.claimTotalDisplay.waitFor({ state: 'visible' });
    const rawText = await this.claimTotalDisplay.textContent();

    if (!rawText || rawText.trim() === '') {
      return 0;
    }

    // Remove currency symbols, commas, and whitespace — keep digits and decimal point
    const numericString = rawText.replace(/[^0-9.]/g, '').trim();
    const parsed = parseFloat(numericString);
    return isNaN(parsed) ? 0 : parsed;
  }

  /**
   * Return the current claim status as displayed on the Claim Detail page.
   * OrangeHRM renders status as a coloured chip/badge, e.g. 'Initiated', 'Submitted'.
   *
   * @returns Trimmed status text or null if the badge is not visible
   */
  async getDetailPageStatus(): Promise<string | null> {
    const statusText = await this.claimStatusBadge.textContent();
    return statusText?.trim() ?? null;
  }

  /**
   * Return the number of expense rows currently in the Expense Details table.
   * Returns 0 if no expenses have been added yet.
   */
  async getExpenseRowCount(): Promise<number> {
    return this.expenseTableRows.count();
  }

  // ═══════════════════════════════════════════════════════════════════
  // UTILITY
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Wait for the success toast notification to become visible.
   * Call this immediately after an action that triggers a toast
   * if you need to inspect the toast message before it auto-dismisses.
   */
  async waitForSuccessToast(): Promise<void> {
    await this.successToast.waitFor({ state: 'visible' });
  }

  /**
   * Return true if the My Claims table currently has no rows.
   * Checks for the OrangeHRM 'No Records Found' message.
   */
  async isNoClaimsFound(): Promise<boolean> {
    return this.page.getByText('No Records Found').isVisible();
  }

  /**
   * Return the total number of claim rows currently visible in the table.
   */
  async getClaimRowCount(): Promise<number> {
    return this.claimsTableRows.count();
  }
}