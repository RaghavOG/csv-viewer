import { test, expect } from '@playwright/test';

test.describe('CSVee Canvas E2E Tests', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    // Wait for the dynamic canvas to load
    await page.waitForSelector('header');
  });

  test('loads branding and title', async ({ page }) => {
    await expect(page.locator('text=CSVee')).toBeVisible();
    await expect(page.locator('text=RaghavOG')).toBeVisible();
  });

  test('toggles theme between dark and light', async ({ page }) => {
    const html = page.locator('html');
    const themeBtn = page.locator('button[title*="Mode"]');
    
    // Check initial state
    const isDarkInitially = await html.evaluate((el) => el.classList.contains('dark'));

    // Toggle
    await themeBtn.click();
    const isDarkAfter = await html.evaluate((el) => el.classList.contains('dark'));
    expect(isDarkAfter).not.toBe(isDarkInitially);
  });

  test('opens and closes Help Shortcuts modal', async ({ page }) => {
    const helpBtn = page.locator('button[title*="Shortcuts"]');
    await helpBtn.click();

    await expect(page.locator('text=Shortcuts & How to Use')).toBeVisible();
    await page.locator('text=Got it!').click();
    await expect(page.locator('text=Shortcuts & How to Use')).not.toBeVisible();
  });

  test('opens and closes Paste CSV modal', async ({ page }) => {
    const pasteBtn = page.locator('button:has-text("Paste CSV")');
    await pasteBtn.click();

    await expect(page.locator('text=Paste or Upload CSV / Tabular Data')).toBeVisible();
    await page.locator('button:has-text("Cancel")').click();
    await expect(page.locator('text=Paste or Upload CSV / Tabular Data')).not.toBeVisible();
  });

  test('zoom controls update zoom percentage', async ({ page }) => {
    const zoomText = page.locator('button[title="Reset Zoom to 100%"]');
    await expect(zoomText).toContainText('%');

    const zoomInBtn = page.locator('button[title*="Zoom In"]');
    await zoomInBtn.click();
    
    // Zoom should increase
    const newZoom = await zoomText.textContent();
    expect(newZoom).not.toBe('100%');
  });

  test('edits a column name via double-click and column menu', async ({ page }) => {
    const firstTable = page.locator('table').first();
    await expect(firstTable).toBeVisible();

    const firstHeader = firstTable.locator('thead th').nth(1);
    const originalName = (await firstHeader.locator('span.truncate').textContent())?.trim();
    expect(originalName).toBeTruthy();

    // Double-click to rename
    await firstHeader.locator('div.cursor-pointer').dblclick();
    const input = firstHeader.locator('input[type="text"]');
    await expect(input).toBeVisible();
    await input.fill('Renamed Col');
    await input.press('Enter');

    await expect(firstHeader.locator('span.truncate')).toHaveText('Renamed Col');

    // Rename again via column options menu
    await firstHeader.hover();
    await firstHeader.locator('button[aria-label="Column options for Renamed Col"]').click();
    await firstHeader.locator('button:has-text("Rename Column")').click();

    const menuInput = firstHeader.locator('input[type="text"]');
    await expect(menuInput).toBeVisible();
    await menuInput.fill('Final Col');
    await menuInput.press('Enter');

    await expect(firstHeader.locator('span.truncate')).toHaveText('Final Col');
  });

  test('increases and decreases space between columns', async ({ page }) => {
    const increaseBtn = page.locator('button[aria-label="Increase column spacing"]').first();
    const decreaseBtn = page.locator('button[aria-label="Decrease column spacing"]').first();
    const firstHeader = page.locator('table').first().locator('thead th').nth(1);
    const firstCell = page.locator('table').first().locator('tbody tr').nth(1).locator('td').nth(1);

    await expect(firstHeader).toHaveCSS('padding-left', '12px');
    await expect(firstCell).toHaveCSS('padding-left', '12px');

    await increaseBtn.click();
    await expect(firstHeader).toHaveCSS('padding-left', '16px');
    await expect(firstCell).toHaveCSS('padding-left', '16px');

    await decreaseBtn.click();
    await decreaseBtn.click();
    await expect(firstHeader).toHaveCSS('padding-left', '8px');
    await expect(firstCell).toHaveCSS('padding-left', '8px');
  });

  test('toggles cell text wrapping', async ({ page }) => {
    const wrapBtn = page.locator('button[aria-label="Toggle text wrapping"]').first();
    const firstCell = page.locator('table').first().locator('tbody tr').nth(1).locator('td').nth(1);

    await expect(firstCell).toHaveClass(/truncate/);
    await wrapBtn.click();
    await expect(firstCell).toHaveClass(/whitespace-normal/);
    await wrapBtn.click();
    await expect(firstCell).toHaveClass(/truncate/);
  });

  test('find and replace updates matching cell values', async ({ page }) => {
    const firstCell = page.locator('table').first().locator('tbody tr').nth(1).locator('td').nth(1);
    const originalText = (await firstCell.textContent())?.trim() || '';
    expect(originalText.length).toBeGreaterThan(0);

    await page.locator('button[title="Search rows"]').first().click();
    await page.locator('input[placeholder*="Search text or SQL"]').first().fill(originalText);
    await page.locator('button[aria-label="Toggle Find and Replace"]').first().click();
    await page.locator('input[aria-label="Replace with"]').first().fill('REPLACED_VAL');
    await page.locator('button:has-text("Replace All")').first().click();

    await page.locator('button:has-text("Clear")').first().click();
    await expect(firstCell).toContainText('REPLACED_VAL');
  });

  test('duplicates table, deletes a row, and deduplicates rows', async ({ page }) => {
    const initialTables = await page.locator('table').count();
    await page.locator('button[aria-label="Duplicate Table"]').first().click();
    await expect(page.locator('table')).toHaveCount(initialTables + 1);

    // Delete first data row on the first table
    const firstRowIndexCell = page.locator('table').first().locator('tbody tr').nth(1).locator('td').first();
    const firstDataCell = page.locator('table').first().locator('tbody tr').nth(1).locator('td').nth(1);
    const firstVal = (await firstDataCell.textContent())?.trim();

    await firstRowIndexCell.hover();
    await page.locator('button[aria-label="Delete row 1"]').first().click();
    if (firstVal) {
      await expect(firstDataCell).not.toHaveText(firstVal);
    }

    // Add two empty rows and deduplicate
    const addRowBtn = page.locator('button:has-text("Row")').first();
    await addRowBtn.click();
    await addRowBtn.click();
    const dedupeBtn = page.locator('button[aria-label="Remove duplicate rows"]').first();
    await dedupeBtn.click();
    await expect(dedupeBtn).toContainText('Removed 1');
  });
});
