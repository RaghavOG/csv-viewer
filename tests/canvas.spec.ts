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

  test('reorders column by column number and collapses/expands a column', async ({ page }) => {
    const firstTable = page.locator('table').first();
    const col1Header = firstTable.locator('thead th').nth(1);
    const col2Header = firstTable.locator('thead th').nth(2);

    const col1Name = (await col1Header.locator('span.truncate').textContent())?.trim() || '';
    const col2Name = (await col2Header.locator('span.truncate').textContent())?.trim() || '';
    expect(col1Name).toBeTruthy();
    expect(col2Name).toBeTruthy();

    // Move column 1 to column #3 using the Col # input
    await col1Header.hover();
    await col1Header.locator(`button[aria-label="Column options for ${col1Name}"]`).click();
    const posInput = col1Header.locator(`input[aria-label="Set column number for ${col1Name}"]`);
    await posInput.fill('3');
    await col1Header.locator('button:has-text("Move")').click();

    await expect(firstTable.locator('thead th').nth(1).locator('span.truncate')).toHaveText(col2Name);
    await expect(firstTable.locator('thead th').nth(3).locator('span.truncate')).toHaveText(col1Name);

    // Collapse column 1 (which now holds col2Name)
    const newCol1 = firstTable.locator('thead th').nth(1);
    await newCol1.hover();
    await newCol1.locator(`button[aria-label="Column options for ${col2Name}"]`).click();
    await newCol1.locator('button:has-text("Collapse Column")').click();

    const expandBtn = firstTable.locator(`thead th[aria-label="Expand column ${col2Name}"]`);
    await expect(expandBtn).toBeVisible();
    await expandBtn.click();
    await expect(firstTable.locator('thead th').nth(1).locator('span.truncate')).toHaveText(col2Name);
  });

  test('creates and edits Markdown, Plain Text, and Code cards', async ({ page }) => {
    // 1. Markdown card
    await page.locator('button[aria-label="New Note or Code"]').click();
    await page.locator('textarea').fill('# Project Plan\n\n- **Shipped** feature');
    await page.locator('button:has-text("Drop onto Canvas")').click();

    await expect(page.locator('text=Project Plan').first()).toBeVisible();
    await expect(page.locator('strong:has-text("Shipped")')).toBeVisible();

    // Switch to Edit mode and append text
    await page.locator('button[aria-label="Edit mode"]').last().click();
    const mdEditor = page.locator('textarea').last();
    await mdEditor.fill('# Updated Plan\n\n- **Done**');
    await page.locator('button[aria-label="View mode"]').last().click();
    await expect(page.locator('text=Updated Plan').first()).toBeVisible();

    // 2. Code card (JSON)
    await page.locator('button[aria-label="New Note or Code"]').click();
    await page.getByRole('button', { name: 'Code', exact: true }).click();
    await page.locator('select').first().selectOption('json');
    await page.locator('textarea').fill('{"hello":"world","count":42}');
    await page.locator('button:has-text("Drop onto Canvas")').click();

    await expect(page.locator('button:has-text("Format JSON")')).toBeVisible();
    await page.locator('button:has-text("Format JSON")').click();
    await expect(page.getByText('"hello"').first()).toBeVisible();

    // 3. Plain Text card
    await page.locator('button[aria-label="New Note or Code"]').click();
    await page.locator('button:has-text("Plain Text")').click();
    await page.locator('textarea').fill('Quick office notes line 1');
    await page.locator('button:has-text("Drop onto Canvas")').click();

    await expect(page.locator('textarea:has-text("Quick office notes line 1")')).toBeVisible();
  });

  test('auto-detects Markdown when pasted into Paste CSV modal', async ({ page }) => {
    await page.locator('button:has-text("Paste CSV")').click();
    await page.locator('textarea').fill('# Smart Detected Heading\n\n- **Auto** switched to Markdown');

    await expect(page.getByTestId('auto-detected-badge')).toContainText('Markdown');
    await page.locator('button:has-text("Drop onto Canvas")').click();

    await expect(page.locator('text=Smart Detected Heading').first()).toBeVisible();
    await expect(page.locator('strong:has-text("Auto")')).toBeVisible();
  });

  test('Excalidraw dock creates cards, toggles tools, and supports undo/redo', async ({ page }) => {
    const initialTables = await page.locator('table').count();

    // Quick-create a blank table from the dock
    await page.locator('button[aria-label="New Blank Table"]').click();
    await expect(page.locator('table')).toHaveCount(initialTables + 1);

    // Undo removes the newly created table; Redo brings it back
    await page.locator('button[aria-label="Undo"]').click();
    await expect(page.locator('table')).toHaveCount(initialTables);

    await page.locator('button[aria-label="Redo"]').click();
    await expect(page.locator('table')).toHaveCount(initialTables + 1);

    // Toggle Hand tool and Snap to Grid
    const handBtn = page.locator('button[aria-label="Hand Tool"]');
    await handBtn.click();
    await expect(handBtn).toHaveClass(/bg-indigo-600/);

    const snapBtn = page.locator('button[aria-label="Toggle Snap to Grid"]');
    await snapBtn.click();
    await expect(snapBtn).toHaveClass(/bg-indigo-100/);
  });
});
