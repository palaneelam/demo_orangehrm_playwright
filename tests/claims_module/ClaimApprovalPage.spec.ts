import { Page, Locator } from '@playwright/test';

/**
 * Page Object Model for the OrangeHRM Claim Approval page.
 *
 * Covers two distinct page states:
 *   1. Approval list  — /web/index.php/claim/viewClaims
 *      Shows all claims awaiting approval for the logged-in supervisor/admin.
 *   2. Claim Detail   — /web/index.php/claim/viewClaim?id=<n>
 *      Read-only expense view with Approve / Reject action buttons.
 *
 * Roles: Supervisor (sees subordinates' claims) | Admin (sees all claims)
 *
 * IMPORTANT — OrangeHRM dropdown behaviour:
 *   The Status filter dropdown is a custom OXD Vue component — NOT a native
 *   <select>. Use the two-step pattern: click trigger → click option.
 *   Never call selectOption() on OXD components — it will throw.
 *
 * IMPORTANT — Approval action flow:
 *   clickApprove()  → OrangeHRM shows a confirmation dialog
 *   fillApprovalRemarks() is called INSIDE the dialog (before confirming)
 *   confirmApproval() clicks Ok to finalise
 *   Use approveClaim() for the full one-call flow.
 */
export class ClaimApprovalPage {
  private readonly page: Page;

  // ── Approval list — search / filter panel ────────────────────────
  /**
   * Employee Name text input in the search panel.
   * Accepts partial name — OrangeHRM does a contains match.
   */
  private readonly employeeNameInput: Locator;

  /**
   * Status dropdown in the search panel (OXD custom combobox).
   * Options: '-- Select --', 'Initiated', 'Submitted',
   *          'Approved', 'Rejected', 'Cancelled'.
   */
  private readonly statusDropdown: Locator;

  /** Date From input in the search panel */
  private readonly dateFromInput: Locator;

  /** Date To input in the search panel */
  private readonly dateToInput: Locator;

  /** Search submit button */
  private readonly searchButton: Locator;

  /** Reset button — clears all filter fields */
  private readonly resetButton: Locator;

  // ── Approval list — table ─────────────────────────────────────────
  /** Table body containing all claim rows in the approval queue */
  private readonly approvalTableBody: Locator;

  /** All data rows inside the approval table */
  private readonly approvalTableRows: Locator;

  // ── Claim Detail page — expense section ──────────────────────────
  /**
   * Total amount displayed on the Claim Detail page.
   * OrangeHRM renders this as plain text, e.g. '327.50'.
   * Located via a 'Total' label anchor to survive layout changes.
   */
  private readonly claimTotalDisplay: Locator;

  /** All expense rows visible in the read-only Expense Details table */
  private readonly expenseTableRows: Locator;

  // ── Claim Detail page — approval actions ─────────────────────────
  /** 'Approve' action button on the Claim Detail page */
  private readonly approveButton: Locator;

  /** 'Reject' action button on the Claim Detail page */
  private readonly rejectButton: Locator;

  /**
   * Remarks textarea that appears inside the Approve / Reject
   * confirmation dialog.
   *
   * OrangeHRM renders an inline remarks field within the dialog
   * for the approver to add context before confirming.
   */
  private readonly approvalRemarksTextarea: Locator;

  /**
   * 'Ok' / confirm button inside the approval or rejection dialog.
   * Clicking this finalises the approve or reject action.
   */
  private readonly confirmActionButton: Locator;

  /**
   * 'Cancel' button inside the approval or rejection dialog.
   * Dismisses the dialog without performing the action.
   */
  private readonly cancelActionButton: Locator;

  /** Success toast — appears after a successful approve or reject */
  private readonly successToast: Locator;

  /** Status chip / badge on the Claim Detail page */
  private readonly claimStatusBadge: Locator;

  // ─────────────────────────────────────────────────────────────────
  constructor(page: Page) {
    this.page = page;

    // ── Approval list — filter panel ──────────────────────────────
    /*
     * Employee Name filter: anchored by label text.
     * Scoped to the table filter panel to avoid matching inputs
     * inside any claim detail section that may be rendered simultaneously.
     */
    this.employeeNameInput = page.locator('.oxd-table-filter').locator(
      '//label[normalize-space()="Employee Name"]'
      + '/ancestor::div[contains(@class,"oxd-input-group")]'
      + '//input'
    );

    /*
     * Status dropdown: the sole OXD combobox in the filter panel.
     * Scoped to .oxd-table-filter to prevent matching detail-page dropdowns.
     */
    this.statusDropdown = page.locator('.oxd-table-filter')
      .locator('.oxd-select-wrapper')
      .first();

    /*
     * Date inputs: OrangeHRM uses placeholder 'yyyy-dd-mm' on date fields.
     * Two are present in the filter — From and To.
     */
    this.dateFromInput = page.locator('.oxd-table-filter')
      .getByPlaceholder('yyyy-dd-mm')
      .nth(0);

    this.dateToInput = page.locator('.oxd-table-filter')
      .getByPlaceholder('yyyy-dd-mm')
      .nth(1);

    this.searchButton = page.getByRole('button', { name: 'Search' });
    this.resetButton  = page.getByRole('button', { name: 'Reset' });

    // ── Approval list — table ─────────────────────────────────────
    this.approvalTableBody = page.locator('.oxd-table-body');
    this.approvalTableRows = page.locator('.oxd-table-body .oxd-table-row');

    // ── Claim Detail — expense section ────────────────────────────
    /*
     * Claim total: anchored to the 'Total' label via XPath.
     * .last() guards against multiple matching elements if the DOM
     * renders subtotals alongside the grand total.
     */
    this.claimTotalDisplay = page.locator(
      '//p[normalize-space()="Total"]/following-sibling::p'
    ).last();

    this.expenseTableRows = page.locator(
      '//h6[contains(text(),"Expense Details")]'
      + '/ancestor::div[contains(@class,"orangehrm-card-container")]'
      + '//.oxd-table-body .oxd-table-row'
    );

    // ── Claim Detail — approval actions ───────────────────────────
    this.approveButton = page.getByRole('button', { name: 'Approve' });
    this.rejectButton  = page.getByRole('button', { name: 'Reject'  });

    /*
     * Remarks textarea inside the confirmation dialog.
     * The dialog is a modal overlay rendered after clicking Approve / Reject.
     * The textarea is anchored to the dialog element to avoid matching
     * other textareas that may be present on the detail page.
     *
     * OrangeHRM dialog selector: .oxd-dialog-container or .orangehrm-modal
     */
    this.approvalRemarksTextarea = page
      .locator('.oxd-dialog-container')
      .locator('textarea')
      .first();

    /*
     * Confirm / Ok button inside the dialog.
     * Scoped to the dialog container to avoid matching page-level buttons.
     */
    this.confirmActionButton = page
      .locator('.oxd-dialog-container')
      .getByRole('button', { name: 'Ok' });

    this.cancelActionButton = page
      .locator('.oxd-dialog-container')
      .getByRole('button', { name: 'Cancel' });

    this.successToast    = page.locator('.oxd-toast--success');
    this.claimStatusBadge = page.locator('.oxd-chip');
  }

  // ═══════════════════════════════════════════════════════════════════
  // NAVIGATION
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Navigate directly to the Claim Approval list page.
   * Waits for the page heading to confirm the page is fully loaded
   * before returning.
   */
  async goto(): Promise<void> {
    await this.page.goto('/web/index.php/claim/viewClaims');
    await this.page
      .getByRole('heading', { name: 'Claim Requests' })
      .waitFor({ state: 'visible' });
  }

  // ═══════════════════════════════════════════════════════════════════
  // APPROVAL LIST — FILTER ACTIONS
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Type an employee name into the Employee Name search field.
   * OrangeHRM performs a server-side contains match — partial names work.
   * Call clickSearch() after this to apply the filter.
   *
   * @param name - Full or partial employee name, e.g. 'Peter' or 'Peter Mac'
   */
  async filterByEmployee(name: string): Promise<void> {
    await this.employeeNameInput.clear();
    await this.employeeNameInput.fill(name);
  }

  /**
   * Select a status value from the Status filter dropdown.
   *
   * The Status field is an OXD custom combobox — NOT a native <select>.
   * Interaction: click trigger → wait for option list → click option.
   *
   * @param status - One of: '-- Select --', 'Initiated', 'Submitted',
   *                 'Approved', 'Rejected', 'Cancelled'
   */
  async filterByStatus(status: string): Promise<void> {
    await this.statusDropdown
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
  }

  /**
   * Set the Date From filter field.
   * Presses Tab after filling to trigger OrangeHRM's Vue blur validation.
   *
   * @param date - Date string in the format expected by OrangeHRM: 'YYYY-MM-DD'
   */
  async setDateFrom(date: string): Promise<void> {
    await this.dateFromInput.clear();
    await this.dateFromInput.fill(date);
    await this.dateFromInput.press('Tab');
  }

  /**
   * Set the Date To filter field.
   * Presses Tab after filling to trigger OrangeHRM's Vue blur validation.
   *
   * @param date - Date string in the format expected by OrangeHRM: 'YYYY-MM-DD'
   */
  async setDateTo(date: string): Promise<void> {
    await this.dateToInput.clear();
    await this.dateToInput.fill(date);
    await this.dateToInput.press('Tab');
  }

  /**
   * Click the Search button to apply the current filter values.
   * Waits for the OrangeHRM async Vue table refresh to complete
   * before returning so callers can immediately query the table.
   */
  async clickSearch(): Promise<void> {
    await this.searchButton.click();
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Click the Reset button to clear all active filter values.
   * Waits for the table to reload with the full unfiltered list.
   */
  async clickReset(): Promise<void> {
    await this.resetButton.click();
    await this.page.waitForLoadState('networkidle');
  }

  // ═══════════════════════════════════════════════════════════════════
  // APPROVAL LIST — QUERY METHODS
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Return true if a claim whose Remarks column contains the given text
   * is currently visible in the approval queue table.
   *
   * Does NOT trigger a search — checks the currently rendered rows only.
   * Call filterByEmployee() + clickSearch() first if you need to narrow results.
   *
   * @param remarks - The remarks / claim name text to look for
   */
  async isClaimInQueue(remarks: string): Promise<boolean> {
    return this.approvalTableBody
      .getByText(remarks, { exact: false })
      .isVisible();
  }

  /**
   * Return the number of claim rows currently visible in the approval table.
   *
   * When no filter is active this reflects the full pending queue count.
   * After filtering it reflects the count of matching rows.
   *
   * NOTE: Does NOT filter to 'Submitted' status automatically.
   * If you need only pending claims, call filterByStatus('Submitted')
   * and clickSearch() first.
   */
  async getPendingClaimCount(): Promise<number> {
    return this.approvalTableRows.count();
  }

  /**
   * Return the status text for the first claim row matching the given remarks.
   *
   * OrangeHRM approval list columns (by nth cell index in each row):
   *   [0] checkbox  [1] Employee Name  [2] Event  [3] Remarks
   *   [4] Status    [5] Date           [6] Actions
   *
   * @param remarks - The remarks text used to identify the claim row
   * @returns Trimmed status string or null if the row is not found
   */
  async getQueuedClaimStatus(remarks: string): Promise<string | null> {
    const matchingRow = this.approvalTableRows.filter({
      has: this.page.getByText(remarks, { exact: false }),
    }).first();

    // Status is in the 5th cell (index 4)
    const statusCell  = matchingRow.locator('.oxd-table-cell').nth(4);
    const statusText  = await statusCell.textContent();
    return statusText?.trim() ?? null;
  }

  /**
   * Return the employee name from the first claim row matching the given remarks.
   * Useful for verifying that a filter returned the expected employee's claim.
   *
   * @param remarks - The remarks text to identify the row
   * @returns Trimmed employee name string or null if the row is not found
   */
  async getClaimEmployeeName(remarks: string): Promise<string | null> {
    const matchingRow = this.approvalTableRows.filter({
      has: this.page.getByText(remarks, { exact: false }),
    }).first();

    // Employee Name is in the 2nd cell (index 1)
    const nameCell = matchingRow.locator('.oxd-table-cell').nth(1);
    const nameText = await nameCell.textContent();
    return nameText?.trim() ?? null;
  }

  // ═══════════════════════════════════════════════════════════════════
  // APPROVAL LIST — NAVIGATION TO DETAIL
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Open the Claim Detail page for the first claim whose Remarks column
   * contains the given text.
   *
   * OrangeHRM navigates to the detail page when any cell in a claim row
   * is clicked. This method clicks the Remarks cell directly because it
   * always contains readable text and is reliably clickable.
   *
   * After the click, waits for either the Approve or Reject button to
   * confirm the detail page has loaded before returning.
   *
   * @param remarks - The remarks text that identifies the target claim row
   */
  async openClaimByRemarks(remarks: string): Promise<void> {
    const matchingRow = this.approvalTableRows.filter({
      has: this.page.getByText(remarks, { exact: false }),
    }).first();

    // Click the cell that contains the remarks text
    await matchingRow
      .getByText(remarks, { exact: false })
      .click();

    // Wait for the detail page action buttons to confirm page transition
    await this.approveButton.waitFor({ state: 'visible' });
  }

  // ═══════════════════════════════════════════════════════════════════
  // CLAIM DETAIL PAGE — QUERY METHODS
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Return the claim total amount as a JavaScript number.
   *
   * OrangeHRM renders the total as plain text, e.g. '327.50' or 'USD 327.50'.
   * This method strips all non-numeric characters except the decimal point
   * and parses the result as a float.
   *
   * @returns The total as a number, e.g. 327.5
   *          Returns 0 if the element is not found or the text is empty.
   */
  async getClaimTotal(): Promise<number> {
    await this.claimTotalDisplay.waitFor({ state: 'visible' });
    const rawText = await this.claimTotalDisplay.textContent();

    if (!rawText || rawText.trim() === '') {
      return 0;
    }

    // Keep only digits and the decimal point
    const numericString = rawText.replace(/[^0-9.]/g, '').trim();
    const parsed        = parseFloat(numericString);
    return isNaN(parsed) ? 0 : parsed;
  }

  /**
   * Return the number of expense lines visible in the read-only
   * Expense Details table on the Claim Detail page.
   */
  async getExpenseRowCount(): Promise<number> {
    return this.expenseTableRows.count();
  }

  /**
   * Return the current claim status displayed on the Claim Detail page.
   * OrangeHRM renders this as a coloured chip, e.g. 'Submitted', 'Approved'.
   *
   * @returns Trimmed status text or null if the badge is not present
   */
  async getDetailPageStatus(): Promise<string | null> {
    const text = await this.claimStatusBadge.textContent();
    return text?.trim() ?? null;
  }

  /**
   * Return true if an attachment is listed on the Claim Detail page.
   * Useful for verifying that the employee's uploaded receipt is visible
   * to the approver before they approve.
   */
  async hasAttachment(): Promise<boolean> {
    return this.page
      .locator('.orangehrm-attachment-list-item')
      .first()
      .isVisible();
  }

  // ═══════════════════════════════════════════════════════════════════
  // CLAIM DETAIL PAGE — APPROVAL / REJECTION ACTIONS
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Click the 'Approve' button on the Claim Detail page.
   *
   * OrangeHRM displays a confirmation dialog after this click.
   * The dialog contains a Remarks textarea and an Ok button.
   * Call fillApprovalRemarks() and then confirmApproval() after this.
   *
   * NOTE: The Approve button is only rendered when the claim is in a
   * state that allows approval (e.g. 'Submitted'). It is not present
   * on already-approved or rejected claims.
   */
  async clickApprove(): Promise<void> {
    await this.approveButton.click();
    // Wait for the confirmation dialog to appear before returning
    await this.page
      .locator('.oxd-dialog-container')
      .waitFor({ state: 'visible' });
  }

  /**
   * Click the 'Reject' button on the Claim Detail page.
   *
   * OrangeHRM displays a confirmation dialog after this click.
   * Call fillApprovalRemarks() (for the rejection reason) and
   * confirmApproval() after this method.
   */
  async clickReject(): Promise<void> {
    await this.rejectButton.click();
    await this.page
      .locator('.oxd-dialog-container')
      .waitFor({ state: 'visible' });
  }

  /**
   * Fill the Remarks textarea inside the Approve / Reject confirmation dialog.
   *
   * The dialog textarea is scoped to .oxd-dialog-container to prevent
   * matching any other textareas that may be present on the detail page.
   *
   * @param text - The approval or rejection reason to enter
   *               Pass '' to leave blank (may be optional in OrangeHRM)
   */
  async fillApprovalRemarks(text: string): Promise<void> {
    await this.approvalRemarksTextarea.clear();
    await this.approvalRemarksTextarea.fill(text);
  }

  /**
   * Click the 'Ok' button inside the approval / rejection confirmation dialog.
   *
   * After confirming, OrangeHRM reloads the Claim Detail page with the
   * updated status ('Approved' or 'Rejected'). This method waits for
   * networkidle to confirm the reload has completed.
   */
  async confirmApproval(): Promise<void> {
    await this.confirmActionButton.click();
    // Wait for the dialog to close
    await this.page
      .locator('.oxd-dialog-container')
      .waitFor({ state: 'hidden' });
    // Wait for the page to reload with the new claim status
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Cancel an in-progress approval or rejection by clicking Cancel
   * inside the confirmation dialog. The claim status is not changed.
   */
  async cancelAction(): Promise<void> {
    await this.cancelActionButton.click();
    await this.page
      .locator('.oxd-dialog-container')
      .waitFor({ state: 'hidden' });
  }

  // ═══════════════════════════════════════════════════════════════════
  // COMPOSITE — FULL APPROVE FLOW
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Complete end-to-end claim approval in a single method call.
   *
   * Flow:
   *   1. openClaimByRemarks(remarks) — opens the detail page for the claim
   *   2. clickApprove()              — clicks Approve and waits for dialog
   *   3. fillApprovalRemarks(text)   — enters remarks inside the dialog
   *   4. confirmApproval()           — clicks Ok and waits for page reload
   *
   * After this method returns, the claim status on the detail page
   * will reflect the approval (e.g. 'Approved' or 'Awaiting Admin Approval'
   * depending on whether a second-level approval is configured).
   *
   * @param remarks      - The remarks text identifying the claim in the queue
   * @param approvalNote - Text to enter in the approval remarks field
   *                       Defaults to 'Approved' if not provided
   */
  async approveClaim(
    remarks: string,
    approvalNote: string = 'Approved'
  ): Promise<void> {
    await this.openClaimByRemarks(remarks);
    await this.clickApprove();
    await this.fillApprovalRemarks(approvalNote);
    await this.confirmApproval();
  }

  /**
   * Complete end-to-end claim rejection in a single method call.
   *
   * Flow:
   *   1. openClaimByRemarks(remarks) — opens the detail page
   *   2. clickReject()               — clicks Reject and waits for dialog
   *   3. fillApprovalRemarks(reason) — enters the rejection reason
   *   4. confirmApproval()           — clicks Ok and waits for page reload
   *
   * @param remarks       - The remarks text identifying the claim in the queue
   * @param rejectionNote - Reason for rejection to enter in the remarks field
   */
  async rejectClaim(
    remarks: string,
    rejectionNote: string
  ): Promise<void> {
    await this.openClaimByRemarks(remarks);
    await this.clickReject();
    await this.fillApprovalRemarks(rejectionNote);
    await this.confirmApproval();
  }

  // ═══════════════════════════════════════════════════════════════════
  // UTILITY
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Wait for the success toast notification to appear.
   * Call this immediately after an action that triggers a toast if you
   * need to verify the toast message before it auto-dismisses.
   */
  async waitForSuccessToast(): Promise<void> {
    await this.successToast.waitFor({ state: 'visible' });
  }

  /**
   * Return the text content of the success toast notification.
   * Returns null if the toast is not currently present in the DOM.
   */
  async getSuccessToastText(): Promise<string | null> {
    return this.successToast.textContent();
  }

  /**
   * Return true if the approval table currently shows 'No Records Found'.
   * Useful for asserting that a queue is empty or a filter returned no results.
   */
  async isQueueEmpty(): Promise<boolean> {
    return this.page.getByText('No Records Found').isVisible();
  }

  /**
   * Return true if the Approve button is visible and enabled on the
   * Claim Detail page. Use this before calling clickApprove() to guard
   * against calling it on a claim that is not in an approvable state.
   */
  async isApproveAvailable(): Promise<boolean> {
    const count = await this.approveButton.count();
    if (count === 0) return false;
    return this.approveButton.isVisible();
  }
}