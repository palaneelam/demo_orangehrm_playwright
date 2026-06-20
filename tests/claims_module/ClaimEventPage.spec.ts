import { Page, Locator } from '@playwright/test';

/**
 * Page Object Model for the OrangeHRM Claim Events configuration page.
 * URL: /web/index.php/claim/viewEvents
 * Role required: Admin
 *
 * This page allows admin users to create, edit, delete and manage
 * Claim Events used in the employee claim submission workflow.
 */
export class ClaimEventPage {
  private readonly page: Page;

  // ── List page locators ────────────────────────────────────────────
  /** 'Add' button in the top-right of the Events list */
  private readonly addButton: Locator;

  /** The table body containing all event rows */
  private readonly tableBody: Locator;

  /** All data rows inside the events table */
  private readonly tableRows: Locator;

  /** Search / filter input for event name */
  private readonly searchInput: Locator;

  /** Search submit button on the filter panel */
  private readonly searchButton: Locator;

  /** Reset filter button */
  private readonly resetButton: Locator;

  /** Delete button in the top action bar (active when a row is checked) */
  private readonly deleteButton: Locator;

  /** Confirmation dialog 'Yes, Delete' button */
  private readonly confirmDeleteButton: Locator;

  // ── Add / Edit form locators ──────────────────────────────────────
  /**
   * Name input on the Add/Edit Event form (required).
   * Anchored to its label to survive layout changes.
   */
  private readonly nameInput: Locator;

  /**
   * Description textarea on the Add/Edit Event form.
   * Anchored to its label.
   */
  private readonly descriptionInput: Locator;

  /**
   * Status toggle on the Add/Edit Event form.
   * OrangeHRM renders this as a custom OXD switch — NOT a native <select>.
   * The underlying hidden <input type="checkbox"> drives the state;
   * the visible <span class="oxd-switch-input"> is what gets clicked.
   */
  private readonly statusToggle: Locator;

  /**
   * Hidden checkbox backing the Status toggle.
   * Used to READ the current state (isChecked) without triggering a click.
   */
  private readonly statusCheckbox: Locator;

  /** Save button on the Add/Edit Event form */
  private readonly saveButton: Locator;

  /** 'Required' validation error — appears under empty Name on Save */
  private readonly requiredError: Locator;

  /** Green success toast that appears after a successful Save */
  private readonly successToast: Locator;

  // ─────────────────────────────────────────────────────────────────
  constructor(page: Page) {
    this.page = page;

    // ── List page ─────────────────────────────────────────────────
    this.addButton           = page.getByRole('button', { name: 'Add' });
    this.tableBody           = page.locator('.oxd-table-body');
    this.tableRows           = page.locator('.oxd-table-body .oxd-table-row');
    this.searchInput         = page.getByPlaceholder('Type for hints...');
    this.searchButton        = page.getByRole('button', { name: 'Search' });
    this.resetButton         = page.getByRole('button', { name: 'Reset' });
    this.deleteButton        = page.getByRole('button', { name: 'Delete Selected' });
    this.confirmDeleteButton = page.getByRole('button', { name: 'Yes, Delete' });

    // ── Add / Edit form ───────────────────────────────────────────
    /*
     * XPath anchored to each field's visible label.
     * This pattern is the most resilient strategy for OrangeHRM because:
     *   - OrangeHRM does NOT use data-testid attributes consistently
     *   - Field IDs are dynamically generated per Vue render
     *   - nth-child / position-based locators break when the form gains a field
     * The label text is stable across OrangeHRM releases.
     */
    this.nameInput = page.locator(
      '//label[normalize-space()="Name"]'
      + '/ancestor::div[contains(@class,"oxd-input-group")]'
      + '//input[@class="oxd-input oxd-input--active"]'
    );

    this.descriptionInput = page.locator(
      '//label[normalize-space()="Description"]'
      + '/ancestor::div[contains(@class,"oxd-input-group")]'
      + '//textarea'
    );

    // Visible toggle span — this is what receives the click
    this.statusToggle = page.locator(
      '//label[normalize-space()="Status"]'
      + '/ancestor::div[contains(@class,"oxd-input-group")]'
      + '//span[contains(@class,"oxd-switch-input")]'
    );

    // Hidden checkbox — used only to read current Active / Inactive state
    this.statusCheckbox = page.locator(
      '//label[normalize-space()="Status"]'
      + '/ancestor::div[contains(@class,"oxd-input-group")]'
      + '//input[@type="checkbox"]'
    );

    this.saveButton    = page.getByRole('button', { name: 'Save' });
    this.requiredError = page.getByText('Required').first();
    this.successToast  = page.locator('.oxd-toast--success');
  }

  // ═══════════════════════════════════════════════════════════════════
  // NAVIGATION
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Navigate directly to the Claim Events configuration page.
   * Waits for the 'Events' page heading to confirm the page is loaded.
   */
  async goto(): Promise<void> {
    await this.page.goto('/web/index.php/claim/viewEvents');
    await this.page
      .getByRole('heading', { name: 'Events' })
      .waitFor({ state: 'visible' });
  }

  // ═══════════════════════════════════════════════════════════════════
  // ADD / EDIT FORM ACTIONS
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Click the 'Add' button to open the Add Event form.
   * Waits for the Name input to become visible before returning,
   * so callers can immediately call fillEventName() without extra waits.
   */
  async clickAdd(): Promise<void> {
    await this.addButton.click();
    await this.nameInput.waitFor({ state: 'visible' });
  }

  /**
   * Clear then fill the Name field on the Add/Edit Event form.
   * @param name - The claim event name (required — leave blank to test validation)
   */
  async fillEventName(name: string): Promise<void> {
    await this.nameInput.clear();
    await this.nameInput.fill(name);
  }

  /**
   * Clear then fill the Description textarea on the Add/Edit Event form.
   * @param desc - Description text (optional field)
   */
  async fillDescription(desc: string): Promise<void> {
    await this.descriptionInput.clear();
    await this.descriptionInput.fill(desc);
  }

  /**
   * Set the Status toggle on the Add/Edit Event form.
   *
   * OrangeHRM renders Status as a custom OXD toggle switch.
   * The toggle is NOT a native <select> or radio group — it is a
   * styled <span> backed by a hidden <input type="checkbox">.
   *
   * Behaviour:
   *   - The Add form opens with Status = Active (checked) by default.
   *   - This method reads the current checkbox state and only clicks
   *     the toggle if a state change is actually required — preventing
   *     unintended double-toggles.
   *
   * @param status - 'Active' or 'Inactive' (case-insensitive)
   */
  async setStatus(status: string): Promise<void> {
    const shouldBeActive  = status.trim().toLowerCase() === 'active';
    const isCurrentlyActive = await this.statusCheckbox.isChecked();

    if (shouldBeActive !== isCurrentlyActive) {
      await this.statusToggle.click();
    }
  }

  /**
   * Click the 'Save' button on the Add/Edit Event form.
   * This method does NOT wait for the success toast — use
   * createEvent() for a fully-awaited save, or call
   * waitForSuccessToast() separately if you need to inspect the toast.
   */
  async clickSave(): Promise<void> {
    await this.saveButton.click();
  }

  /**
   * Full end-to-end event creation in a single method call.
   *
   * Flow: clickAdd → fillEventName → fillDescription → setStatus → clickSave
   * Waits for the green success toast to confirm the save completed,
   * then waits for the toast to disappear before returning so callers
   * are not blocked by a stale toast on the next interaction.
   *
   * @param name   - Event name (required)
   * @param desc   - Event description — pass '' to leave blank
   * @param status - 'Active' (default) or 'Inactive'
   */
  async createEvent(
    name: string,
    desc: string = '',
    status: string = 'Active'
  ): Promise<void> {
    await this.clickAdd();
    await this.fillEventName(name);

    if (desc.length > 0) {
      await this.fillDescription(desc);
    }

    await this.setStatus(status);
    await this.clickSave();

    await this.successToast.waitFor({ state: 'visible' });
    await this.successToast.waitFor({ state: 'hidden' });
  }

  // ═══════════════════════════════════════════════════════════════════
  // LIST PAGE — QUERY METHODS
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Return true if an event with the given name is visible in the
   * currently rendered table rows.
   *
   * NOTE: This checks only what is currently visible on screen.
   * If you need to search first, call searchEvent(name) before this method.
   *
   * @param name - The exact event name text to look for
   */
  async isEventInList(name: string): Promise<boolean> {
    return this.tableBody
      .getByText(name, { exact: true })
      .isVisible();
  }

  /**
   * Return the total number of event rows currently rendered in the table.
   * Call searchEvent() first to filter results before counting.
   */
  async getEventCount(): Promise<number> {
    return this.tableRows.count();
  }

  // ═══════════════════════════════════════════════════════════════════
  // SEARCH / FILTER
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Filter the events table by name using the search panel.
   * Waits for the OrangeHRM async Vue table refresh to complete.
   *
   * @param name - Partial or full event name to search for
   */
  async searchEvent(name: string): Promise<void> {
    await this.searchInput.clear();
    await this.searchInput.fill(name);
    await this.searchButton.click();
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Click the Reset button to clear all active search filters.
   * Waits for the table to reload with unfiltered results.
   */
  async resetSearch(): Promise<void> {
    await this.resetButton.click();
    await this.page.waitForLoadState('networkidle');
  }

  // ═══════════════════════════════════════════════════════════════════
  // DELETE
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Delete the first event matching the given name.
   *
   * Flow:
   *   1. Call searchEvent(name) to isolate the target row
   *   2. Tick the checkbox on the first matching row
   *   3. Click 'Delete Selected' (button becomes active after checkbox tick)
   *   4. Confirm the OrangeHRM deletion dialog
   *   5. Wait for the table to refresh
   *
   * If multiple rows match the search term, only the FIRST row is deleted.
   *
   * @param name - Exact or partial name of the event to delete
   */
  async deleteEvent(name: string): Promise<void> {
    await this.searchEvent(name);

    // Check the checkbox in the first matching row
    const firstRow = this.tableRows.first();
    const rowCheckbox = firstRow.locator('input[type="checkbox"]');
    await rowCheckbox.check();

    // The Delete Selected button is now active — click it
    await this.deleteButton.click();

    // Confirm the deletion dialog
    await this.confirmDeleteButton.waitFor({ state: 'visible' });
    await this.confirmDeleteButton.click();

    // Wait for the table to refresh after deletion
    await this.page.waitForLoadState('networkidle');
  }

  // ═══════════════════════════════════════════════════════════════════
  // UTILITY / STATE QUERIES
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Return true if the 'Required' field-level validation error is visible.
   * Use this after calling clickSave() with an empty Name field.
   */
  async isRequiredErrorVisible(): Promise<boolean> {
    return this.requiredError.isVisible();
  }

  /**
   * Wait until the success toast notification is visible on screen.
   * Useful when you need to verify toast content before it auto-dismisses.
   */
  async waitForSuccessToast(): Promise<void> {
    await this.successToast.waitFor({ state: 'visible' });
  }

  /**
   * Return the full text content of the success toast notification.
   * Returns null if the toast is not currently present in the DOM.
   */
  async getSuccessToastText(): Promise<string | null> {
    return this.successToast.textContent();
  }

  /**
   * Return the Status value displayed for a named event in the table.
   * Searches for the event first to isolate the correct row,
   * then reads the text of the third cell (Name | Description | Status).
   *
   * @param name - Exact event name to look up in the table
   * @returns Trimmed status text, e.g. 'Active' or 'Inactive', or null
   */
  async getEventStatus(name: string): Promise<string | null> {
    await this.searchEvent(name);
    const firstRow = this.tableRows.first();
    // Column order: [checkbox] [Name] [Description] [Status] [Actions]
    // nth(0) = checkbox cell, nth(1) = Name, nth(2) = Description, nth(3) = Status
    const statusText = await firstRow
      .locator('.oxd-table-cell')
      .nth(3)
      .textContent();
    return statusText?.trim() ?? null;
  }
}