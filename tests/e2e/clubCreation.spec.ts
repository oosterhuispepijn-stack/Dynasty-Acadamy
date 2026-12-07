import { test, expect, type Page } from '@playwright/test';

const freshStart = async (page: Page) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
};

test.describe('club and manager creation', () => {
    test('a preset fills the wizard, edits stick, and the club shows in the game', async ({ page }) => {
        await freshStart(page);
        await page.getByRole('button', { name: 'Start New Save' }).click();
        await expect(page.getByRole('heading', { name: /New Save Setup/ })).toBeVisible();

        await page.getByRole('button', { name: /Fallen Giant/ }).click();
        await expect(page.getByLabel('Club name')).toHaveValue('Royal Kingsbridge');

        await page.getByLabel('Club name').fill('Kingsbridge Royal');
        await page.getByLabel('Nickname').fill('The Kings');
        await page.getByRole('button', { name: 'Roundel' }).click();
        await page.getByRole('button', { name: /Next: Manager/ }).click();

        await page.getByLabel('Manager name').fill('Test Manager');
        await page.getByRole('button', { name: /Talent Spotter/ }).click();
        await page.getByRole('button', { name: 'Lower Negotiating' }).click();
        await expect(page.getByText(/1 of \d+ points left/)).toBeVisible();
        await page.getByRole('button', { name: /Next: Rules/ }).click();
        await page.getByRole('button', { name: /Next: Review/ }).click();

        await expect(page.getByText('Kingsbridge Royal (RKB)')).toBeVisible();
        await expect(page.getByText(/Talent Spotter · National A Licence · International past/)).toBeVisible();

        await page.getByLabel('Save this setup as a preset').fill('My Kings');
        await page.getByRole('button', { name: 'Save preset' }).click();
        await expect(page.getByText('Saved preset “My Kings”.')).toBeVisible();

        await page.getByRole('button', { name: 'Create Save' }).click();
        await expect(page.locator('#sidebar .brand-name')).toHaveText('Kingsbridge Royal');
        await expect(page.locator('.manager-meta')).toContainText('Talent Spotter');
        await page.locator('#sidebar').getByRole('button', { name: 'Manager' }).click();
        await expect(page.getByRole('heading', { name: 'Test Manager' })).toBeVisible();
        await page.locator('#sidebar').getByRole('button', { name: 'Map' }).click();
        await expect(page.getByRole('tab', { name: /South region/ })).toBeVisible();

        // The custom preset is offered next time.
        // Leaving an unsaved game asks for confirmation (a native confirm).
        page.once('dialog', dialog => dialog.accept());
        await page.getByRole('button', { name: 'Home', exact: true }).click();
        await page.getByRole('button', { name: 'Start New Save' }).click();
        await expect(page.getByRole('button', { name: /^My Kings/ })).toBeVisible();
        await page.getByRole('button', { name: 'Delete preset My Kings' }).click();
        await expect(page.getByRole('button', { name: /^My Kings/ })).toHaveCount(0);
    });

    test('phone width: wizard has no horizontal scroll', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await freshStart(page);
        await page.getByRole('button', { name: 'Start New Save' }).click();
        await page.getByRole('button', { name: /Town Academy/ }).click();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow).toBeLessThanOrEqual(0);
    });
});
