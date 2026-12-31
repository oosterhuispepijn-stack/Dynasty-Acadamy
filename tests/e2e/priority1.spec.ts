import { test, expect, type Page } from '@playwright/test';

async function startNewSave(page: Page) {
    await page.goto('/');
    await page.getByRole('button', { name: 'Start New Save' }).click();
    await expect(page.getByText('New Save Setup')).toBeVisible();
    await page.getByRole('button', { name: 'Create Save' }).click();
    await expect(page.locator('#sidebar')).toBeVisible();
}

test.describe('Priority 1 features and Match Night UI', () => {
    test('dashboard renders Match Night fixture ticket, stat strip, board panel, and SVG charts', async ({ page }) => {
        await startNewSave(page);

        await expect(page.locator('.fixture-ticket')).toBeVisible();
        await expect(page.locator('.stat-strip')).toBeVisible();
        await expect(page.getByRole('heading', { name: 'Board', exact: true })).toBeVisible();
        await expect(page.getByText(/Reviews at weeks 12, 24 and 34/)).toBeVisible();

        // AcademyPipeline SVG chart + ResultsBars chart panel render on Dashboard.
        await expect(page.locator('.chart-panel svg').first()).toBeVisible();
        await expect(page.getByRole('heading', { name: 'Results by goal difference' })).toBeVisible();
    });

    test('squad registration allows toggling players, auto-registering, and confirming lists', async ({ page }) => {
        await startNewSave(page);

        await page.locator('#sidebar li', { hasText: 'Registration' }).first().click();
        await expect(page.getByRole('heading', { name: 'Squad registration' })).toBeVisible();
        await expect(page.getByText('Places used')).toBeVisible();

        const toggleBtn = page.locator('tbody button.table-action').first();
        if ((await toggleBtn.count()) > 0) {
            const before = await toggleBtn.innerText();
            await toggleBtn.click();
            const after = await toggleBtn.innerText();
            expect(after).not.toBe(before);
        }

        await page.getByRole('button', { name: 'Auto-register' }).click();
        await expect(page.getByText('Strongest legal lists registered.')).toBeVisible();

        await page.getByRole('button', { name: 'Confirm lists' }).click();
        await expect(page.getByText(/confirmed|registered/i).first()).toBeVisible();
    });

    test('Priority 1 views render pipeline, financial regulations, cash composition, and points race', async ({ page }) => {
        await startNewSave(page);

        // Academy pipeline chart
        await page.locator('#sidebar li', { hasText: 'Academy' }).first().click();
        await expect(page.getByRole('heading', { name: 'Youth Academy' })).toBeVisible();
        await expect(page.locator('.chart-panel svg').first()).toBeVisible();

        // Transfers (tabbed hub: Offers, Sell & list, Free agents, Loans, Clauses)
        await page.locator('#sidebar li', { hasText: 'Transfers' }).first().click();
        await expect(page.getByRole('heading', { name: 'Transfers' })).toBeVisible();
        await page.getByRole('tab', { name: /Loans/ }).click();
        await expect(page.getByRole('tabpanel', { name: 'Loans' })).toBeVisible();

        // Finances (FinancialRegsCard + CashComposition)
        await page.locator('#sidebar li', { hasText: 'Finances' }).first().click();
        await expect(page.getByRole('heading', { name: 'Squad cost ratio' })).toBeVisible();
        await expect(page.getByRole('heading', { name: 'Wages to revenue' })).toBeVisible();
        await expect(page.getByRole('heading', { name: 'Weekly cash' })).toBeVisible();

        // League (Standings + PointsRace)
        await page.locator('#sidebar li', { hasText: 'League' }).first().click();
        await expect(page.getByRole('heading', { name: 'Standings' })).toBeVisible();
        await expect(page.getByRole('heading', { name: 'Points race' })).toBeVisible();

        // Analytics & Report (ResultsBars)
        await page.locator('#sidebar li', { hasText: 'Analytics & Report' }).first().click();
        await expect(page.getByRole('heading', { name: 'Results by goal difference' })).toBeVisible();
    });

    test('mobile 390x844 layout has no horizontal overflow and sidebar drawer opens and closes', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto('/');
        await page.getByRole('button', { name: 'Start New Save' }).click();
        await page.getByRole('button', { name: 'Create Save' }).click();

        const checkNoHorizontalOverflow = async () => {
            const overflow = await page.evaluate(() => ({
                scrollWidth: document.documentElement.scrollWidth,
                innerWidth: window.innerWidth
            }));
            expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth + 1);
        };

        await expect(page.locator('.fixture-ticket')).toBeVisible();
        await checkNoHorizontalOverflow();

        // Open mobile drawer via Menu button
        const menuBtn = page.getByRole('button', { name: 'Menu' });
        await expect(menuBtn).toBeVisible();
        await menuBtn.click();
        await expect(page.locator('#sidebar.mobile-open')).toBeVisible();

        // Navigate to Registration via drawer; drawer should close automatically
        await page.locator('#sidebar li', { hasText: 'Registration' }).first().click();
        await expect(page.getByRole('heading', { name: 'Squad registration' })).toBeVisible();
        await expect(page.locator('#sidebar.mobile-open')).toHaveCount(0);
        await checkNoHorizontalOverflow();

        // Navigate to League and check responsive table containment
        await menuBtn.click();
        await page.locator('#sidebar li', { hasText: 'League' }).first().click();
        await expect(page.getByRole('heading', { name: 'Standings' })).toBeVisible();
        await checkNoHorizontalOverflow();

        // Navigate to Finances and check overflow
        await menuBtn.click();
        await page.locator('#sidebar li', { hasText: 'Finances' }).first().click();
        await expect(page.getByRole('heading', { name: 'Squad cost ratio' })).toBeVisible();
        await checkNoHorizontalOverflow();
    });
});
