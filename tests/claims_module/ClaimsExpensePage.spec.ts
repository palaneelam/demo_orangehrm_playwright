import { Page, Locator } from '@playwright/test';

/**
 * Page Object Model for the Expense Details section of the
 * OrangeHRM Claim Detail page.
 *
 * URL pattern: /web/index.php/claim/viewClaim?id=<n>
 *
 * This class manages the expense-line CRUD actions inside an open claim.
 * It is used alongside MyClaimsPage — call MyClaimsPage.createClaim() first
 * to navigate to the detail page, then use ClaimExpensePage to add expenses.
 *
 * IMPORTANT — OrangeHRM dropdown behaviour:
 *   The Expense Type dropdown is a custom OXD Vue combobox — NOT a native
 *   <select>. Use the two-step click-trigger → click-option pattern.
 *   Never call selectOption() on OXD components — it will throw.
 */
export class ClaimExpensePage {
  private readonly page: Page;

  // ── Expense Details section — Add button ─────────────────────────
  /**
   * 'Add' button scoped to the Expense Details card.
   * XPath anchors to the section heading to avoid matching the page-level
   * Add button that is also present on the My Claims list page.
   */
  private readonly expenseAddButton: Locator;

  // ── Expense entry form (rendered inside the section after clicking Add)
  /**
   * Expense Type dropdown trigger — OXD custom combobox.
   * Anchored to the 'Expense Type' label.
   */
  private readonly expenseTypeDropdown: Locator;

  /**
   * Date input — accepts 'YYYY-MM-DD'.
   * Must be followed by Tab to trigger OrangeHRM's Vue blur event;
   * without it the value is not registered by the component.
   */
  private readonly dateInput: Locator;

  /**
   * Amount input — numeric field.
   * OrangeHRM accepts values like '220.00', '65.50'.
   */
  private readonly amountInput: Locator;

  /**
   * Note / description input for the expense line.
   * Label may read 'Note' or 'Description' depending on OrangeHRM version.
   */
  private readonly noteInput: Locator;

  /**
   * 'Save' button — commits the expense entry form.
   * After clicking, OrangeHRM recalculates the claim total via an API call.
   */
  private readonly saveButton: Locator;

  // ── Expense table ─────────────────────────────────────────────────
  /**
   * All expense rows inside the Expense Details table.
   * Scoped to the Expense Details card to avoid matching rows
   * from other tables that may be present on the page.
   */
  private readonly expenseTableRows: Locator;

  /**
   * Claim total display — plain text rendered below the expense table.
   * Updated by OrangeHRM after every expense Save.
   * e.g. '220.00', '285.50', '327.50'
   */
  private readonly claimTotalDisplay: Locator;

  // ─────────────────────────────────────────────────────────────────
  constructor(page: Page) {
    this.page = page;

    // ── Expense Details section — Add button ──────────────────────
    this.expenseAddButton = page.locator(
      '//h6[contains(text(),"Expense Details")]'
      + '/ancestor::div[contains(@class,"orangehrm-card-container")]'
      + '//button[normalize-space()="Add"]'
    );

    // ── Expense entry form ────────────────────────────────────────
    /*
     * All form fields are anchored to their visible label text via XPath.
     * This is the most stable strategy for OrangeHRM because:
     *   - Vue generates dynamic field IDs on each render cycle
     *   - nth-child positions break when the form gains a new field
     *   - Label text is stable across OrangeHRM minor releases
     */
    this.expenseTypeDropdown = page.locator(
      '//label[normalize-space()="Expense Type"]'
      + '/ancestor::div[contains(@class,"oxd-input-group")]'
      + '//div[contains(@class,"oxd-select-wrapper")]'
    );

    this.dateInput = page.locator(
      '//label[normalize-space()="Date"]'
      + '/ancestor::div[contains(@class,"oxd-input-group")]'
      + '//input'
    );

    this.amountInput = page.locator(
      '//label[normalize-space()="Amount"]'
      + '/ancestor::div[contains(@class,"oxd-input-group")]'
      + '//input'
    );

    /*
     * 'Note' label — fall back to 'Description' if OrangeHRM version differs.
     * The locator targets the first textarea or text input in the form group
     * labelled 'Note'. Adjust the label text to match your OrangeHRM version.
     */
    this.noteInput = page.locator(
      '//label[normalize-space()="Note"]'
      + '/ancestor::div[contains(@class,"oxd-input-group")]'
      + '//input'
    );

    this.saveButton = page.getByRole('button', { name: 'Save' });

    // ── Expense table ─────────────────────────────────────────────
    this.expenseTableRows = page.locator(
      '//h6[contains(text(),"Expense Details")]'
      + '/ancestor::div[contains(@class,"orangehrm-card-container")]'
      + '//div[contains(@class,"oxd-table-body")]'
      + '//div[contains(@class,"oxd-table-row")]'
    );

    /*
     * Claim total: anchored to the 'Total' label sibling pattern.
     * .last() guards against subtotal nodes that may render above the grand total.
     */
    this.claimTotalDisplay = page.locator(
      '//p[normalize-space()="Total"]/following-sibling::p'
    ).last();
  }

  // ═══════════════════════════════════════════════════════════════════
  // EXPENSE LINE — FIELD ACTIONS
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Click the 'Add' button inside the Expense Details section.
   * Waits for the Expense Type dropdown to become visible before returning,
   * confirming the expense entry form has rendered.
   */
  async clickAddExpense(): Promise<void> {
    await this.expenseAddButton.click();
    await this.expenseTypeDropdown.waitFor({ state: 'visible' });
  }

  /**
   * Select an Expense Type from the OXD custom combobox dropdown.
   *
   * The Expense Type field is NOT a native <select>.
   * Interaction: click trigger → wait for option list → click option → wait for close.
   *
   * @param type - Exact label of the expense type, e.g. 'Accommodation', 'Meals'
   */
  async selectExpenseType(type: string): Promise<void> {
    await this.expenseTypeDropdown
      .locator('.oxd-select-text-input')
      .click();

    await this.page
      .locator('.oxd-select-dropdown')
      .waitFor({ state: 'visible' });

    await this.page
      .locator('.oxd-select-dropdown')
      .getByRole('option', { name: type, exact: true })
      .click();

    await this.page
      .locator('.oxd-select-dropdown')
      .waitFor({ state: 'hidden' });
  }

  /**
   * Fill the Date field.
   *
   * Presses Tab after filling — required to trigger OrangeHRM's Vue blur
   * event. Without Tab the date component ignores the typed value.
   *
   * @param date - Date string in 'YYYY-MM-DD' format, e.g. '2025-04-10'
   */
  async fillDate(date: string): Promise<void> {
    await this.dateInput.clear();
    await this.dateInput.fill(date);
    await this.dateInput.press('Tab');
  }

  /**
   * Fill the Amount field.
   *
   * @param amount - Amount as a string, e.g. '220.00', '65.50'
   */
  async fillAmount(amount: string): Promise<void> {
    await this.amountInput.clear();
    await this.amountInput.fill(amount);
  }

  /**
   * Fill the Note / Description field.
   *
   * @param note - Free-text note for the expense line
   */
  async fillNote(note: string): Promise<void> {
    await this.noteInput.clear();
    await this.noteInput.fill(note);
  }

  /**
   * Click the 'Save' button to commit the expense entry form.
   *
   * After clicking, OrangeHRM makes an API call to recalculate the claim
   * total. This method waits for networkidle to ensure the total DOM element
   * has updated before returning, so callers can immediately assert on it.
   */
  async clickSave(): Promise<void> {
    await this.saveButton.click();
    await this.page.waitForLoadState('networkidle');
  }

  // ═══════════════════════════════════════════════════════════════════
  // COMPOSITE — FULL ADD EXPENSE FLOW
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Complete end-to-end expense addition in a single method call.
   *
   * Flow: clickAddExpense → selectExpenseType → fillDate →
   *       fillAmount → fillNote → clickSave
   *
   * After this method returns, the new expense row is visible in the table
   * and the claim total has been recalculated by OrangeHRM.
   *
   * @param type   - Expense type label, e.g. 'Accommodation'
   * @param date   - Date in 'YYYY-MM-DD' format
   * @param amount - Amount as a string, e.g. '220.00'
   * @param note   - Note / description for the expense line
   */
  async addExpense(
    type:   string,
    date:   string,
    amount: string,
    note:   string,
  ): Promise<void> {
    await this.clickAddExpense();
    await this.selectExpenseType(type);
    await this.fillDate(date);
    await this.fillAmount(amount);
    await this.fillNote(note);
    await this.clickSave();
  }

  // ═══════════════════════════════════════════════════════════════════
  // QUERY METHODS
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Return the claim total as a JavaScript number.
   *
   * Strips non-numeric characters (currency symbols, whitespace, commas)
   * and parses the remaining string as a float.
   *
   * @returns The total, e.g. 327.5 — returns 0 if the element is not found.
   */
  async getTotal(): Promise<number> {
    await this.claimTotalDisplay.waitFor({ state: 'visible' });
    const rawText = await this.claimTotalDisplay.textContent();

    if (!rawText || rawText.trim() === '') return 0;

    const cleaned = rawText.replace(/[^0-9.]/g, '').trim();
    const parsed  = parseFloat(cleaned);
    return isNaN(parsed) ? 0 : parsed;
  }

  /**
   * Return the number of expense rows in the Expense Details table.
   */
  async getExpenseRowCount(): Promise<number> {
    return this.expenseTableRows.count();
  }

  /**
   * Return the amount from the expense row at the given index (0-based).
   * Useful for verifying individual line amounts after saving.
   *
   * OrangeHRM expense row columns:
   *   [0] Expense Type  [1] Date  [2] Amount  [3] Note  [4] Actions
   *
   * @param rowIndex - Zero-based row index
   * @returns Trimmed amount text, e.g. '220.00', or null if not found
   */
  async getExpenseRowAmount(rowIndex: number): Promise<string | null> {
    const row    = this.expenseTableRows.nth(rowIndex);
    const amount = await row.locator('.oxd-table-cell').nth(2).textContent();
    return amount?.trim() ?? null;
  }

  /**
   * Return true if the Expense Details table is visible on the page.
   */
  async isExpenseTableVisible(): Promise<boolean> {
    return this.page
      .locator('//h6[contains(text(),"Expense Details")]')
      .isVisible();
  }
}