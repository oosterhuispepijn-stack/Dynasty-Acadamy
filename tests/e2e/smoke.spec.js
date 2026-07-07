import { test, expect } from '@playwright/test';

test.describe('Dynasty Academy Manager smoke', () => {
    test('start a new save, advance days, play a match, and visit every screen', async ({ page }) => {
        await page.goto('/');
        await expect(page.getByRole('heading', { name: 'Dynasty Academy Manager' })).toBeVisible();

        // New save flow
        await page.getByRole('button', { name: 'Start New Save' }).click();
        await expect(page.getByText('New Save Setup')).toBeVisible();
        await page.getByRole('button', { name: 'Create Save' }).click();

        // Dashboard is up
        await expect(page.locator('#sidebar')).toBeVisible();
        await expect(page.getByRole('button', { name: 'Advance Day' }).first()).toBeVisible();

        // Navigate through every sidebar screen
        const screens = [
            'Inbox', 'Squad', 'Tactics', 'Training', 'Academy', 'Youth Competitions', 'Recruitment',
            'League', 'Cups & Europe', 'Matchday', 'Scouting', 'Transfers', 'Contracts', 'Staff',
            'Finances', 'Facilities', 'Analytics & Report', 'Legacy & History', 'Settings'
        ];
        for (const screen of screens) {
            await page.locator('#sidebar li', { hasText: screen }).first().click();
            await expect(page.locator('#main-content')).toBeVisible();
        }

        // Advance to the weekend and play the match
        await page.locator('#sidebar li', { hasText: 'Matchday' }).first().click();
        const advance = page.locator('.topbar-actions .topbar-button', { hasText: 'Advance Day' });
        for (let i = 0; i < 6; i++) {
            await advance.click();
        }
        const playButton = page.getByRole('button', { name: 'Play Match' });
        if (await playButton.isEnabled()) {
            await playButton.click();
            await expect(page.getByText('Match Statistics')).toBeVisible();
        }

        // Advance across the week boundary to trigger the weekly tick
        for (let i = 0; i < 3; i++) {
            await advance.click();
        }
        await page.locator('#sidebar li', { hasText: 'Analytics & Report' }).first().click();
        await expect(page.getByText(/Weekly Report/).first()).toBeVisible();

        // Save the game
        await page.getByRole('button', { name: 'Save Game' }).click();
    });

    test('scouting and shortlisting works', async ({ page }) => {
        await page.goto('/');
        await page.getByRole('button', { name: 'Start New Save' }).click();
        await page.getByRole('button', { name: 'Create Save' }).click();

        await page.locator('#sidebar li', { hasText: 'Scouting' }).first().click();
        await page.getByRole('button', { name: 'Run Scouting Assignment' }).click();
        await page.getByRole('button', { name: 'Shortlist' }).first().click();
        await page.locator('#sidebar li', { hasText: 'Transfers' }).first().click();
        await expect(page.getByRole('button', { name: /Bid|Window closed|No funds/ }).first()).toBeVisible();
    });
});
