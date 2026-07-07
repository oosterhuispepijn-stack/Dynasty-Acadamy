import { test, expect } from '@playwright/test';

test.describe('Dynasty Academy Manager smoke', () => {
    test('start a new save and visit every screen', async ({ page }) => {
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

        // Save the game
        await page.getByRole('button', { name: 'Save Game' }).click();
    });

    test('daily tasks are mandatory before advancing, and a full week can be played through', async ({ page }) => {
        await page.goto('/');
        await page.getByRole('button', { name: 'Start New Save' }).click();
        await page.getByRole('button', { name: 'Create Save' }).click();

        const advanceButton = page.locator('.topbar-actions .topbar-button', { hasText: 'Advance Day' });
        const dashboardNav = page.locator('#sidebar li', { hasText: 'Dashboard' }).first();
        const matchdayNav = page.locator('#sidebar li', { hasText: 'Matchday' }).first();

        // A fresh day starts with undone tasks, so advancing is blocked.
        await expect(advanceButton).toBeDisabled();

        const playMatchIfReady = async () => {
            await matchdayNav.click();
            const matchButton = page.locator('.hero-card button');
            if ((await matchButton.innerText()) === 'Play Match') {
                await matchButton.click();
                await expect(page.getByText('Match Statistics')).toBeVisible();
            }
        };

        const completeTodaysTasksAndAdvance = async () => {
            await playMatchIfReady();
            await dashboardNav.click();
            const openTask = page.locator('.task-item button:not(:has-text("Done"))').first();
            while (await openTask.count() > 0) {
                await openTask.click();
                await dashboardNav.click();
            }
            await expect(advanceButton).toBeEnabled();
            await advanceButton.click();
        };

        // Play through a full week (Monday -> Sunday) and roll into the next one.
        for (let i = 0; i < 8; i++) {
            await completeTodaysTasksAndAdvance();
        }

        await page.locator('#sidebar li', { hasText: 'Analytics & Report' }).first().click();
        await expect(page.getByText(/Weekly Report/).first()).toBeVisible();
    });

    test('calendar shows the weekly gameplay loop', async ({ page }) => {
        await page.goto('/');
        await page.getByRole('button', { name: 'Start New Save' }).click();
        await page.getByRole('button', { name: 'Create Save' }).click();

        await page.locator('#sidebar').getByText('View Calendar').click();
        const modal = page.locator('.calendar-modal-content');
        await expect(modal).toBeVisible();
        await expect(modal.getByText('Training Centre').first()).toBeVisible();
        await expect(modal.getByText('Scouting Day').first()).toBeVisible();
        await expect(modal.getByText('Academy Review').first()).toBeVisible();
        await expect(modal.getByText('Tactics Day').first()).toBeVisible();
        await expect(modal.getByText('Club Day').first()).toBeVisible();
        await expect(modal.getByText('Weekly Report').first()).toBeVisible();
        await expect(modal.getByText('Matchday').first()).toBeVisible();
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
