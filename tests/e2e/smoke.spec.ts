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

        // Save the game (sidebar "Save" control)
        await page.getByRole('button', { name: 'Save', exact: true }).click();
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
            await expect(page.getByRole('heading', { name: 'Matchday' })).toBeVisible();
            const matchButton = page.locator('.hero-card button');
            if ((await matchButton.innerText()) === 'Play Match') {
                await matchButton.click();
                // The live match screen opens paused at kick-off; sim it instantly.
                // Instant Result stops once at half-time for the team talk, so a second
                // click plays the match out to full time.
                await page.getByRole('button', { name: /Instant Result/ }).click();
                await page.getByRole('button', { name: /Instant Result/ }).click();
                await page.getByRole('button', { name: /Full-Time Report/ }).click();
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

    test('player profile fits on one screen without scrolling', async ({ page }) => {
        await page.setViewportSize({ width: 1366, height: 768 });
        await page.goto('/');
        await page.getByRole('button', { name: 'Start New Save' }).click();
        await page.getByRole('button', { name: 'Create Save' }).click();

        await page.locator('#sidebar li', { hasText: 'Squad' }).first().click();
        await page.locator('table tbody tr').first().click();

        const modal = page.locator('.player-modal-content');
        await expect(modal).toBeVisible();
        await expect(modal.getByText('Technical', { exact: true })).toBeVisible();
        await expect(modal.getByText('Personality', { exact: true })).toBeVisible();
        await expect(modal.getByText('Season / Career')).toBeVisible();

        const { scrollHeight, clientHeight } = await modal.evaluate(el => ({
            scrollHeight: el.scrollHeight,
            clientHeight: el.clientHeight
        }));
        expect(scrollHeight).toBeLessThanOrEqual(clientHeight);
    });

    test('players can be selected and compared side by side', async ({ page }) => {
        await page.goto('/');
        await page.getByRole('button', { name: 'Start New Save' }).click();
        await page.getByRole('button', { name: 'Create Save' }).click();

        await page.locator('#sidebar li', { hasText: 'Squad' }).first().click();
        const checkboxes = page.locator('table tbody input[type="checkbox"]');
        await checkboxes.nth(0).check();
        await checkboxes.nth(1).check();

        const compareBar = page.locator('.compare-bar');
        await expect(compareBar).toBeVisible();
        const compareButton = compareBar.getByRole('button', { name: /Compare \(2\)/ });
        await expect(compareButton).toBeEnabled();
        await compareButton.click();

        const modal = page.locator('.compare-modal-content');
        await expect(modal).toBeVisible();
        await expect(modal.getByText('Compare Players')).toBeVisible();
        await expect(modal.getByText('Overall')).toBeVisible();
        await expect(modal.getByText('Personality', { exact: true })).toBeVisible();
    });

    test('the tactics pitch shows the formation and updates when it changes', async ({ page }) => {
        await page.goto('/');
        await page.getByRole('button', { name: 'Start New Save' }).click();
        await page.getByRole('button', { name: 'Create Save' }).click();

        await page.locator('#sidebar li', { hasText: 'Tactics' }).first().click();

        await expect(page.getByText('4-3-3 on the Pitch')).toBeVisible();
        await expect(page.locator('.formation-token')).toHaveCount(11);

        await page.getByRole('button', { name: '4-4-2', exact: true }).click();
        await expect(page.getByText('4-4-2 on the Pitch')).toBeVisible();
        await expect(page.locator('.formation-token')).toHaveCount(11);

        // Clicking a player's name opens that player's profile.
        await page.locator('.formation-token-name').first().click();
        await expect(page.locator('.player-modal-content')).toBeVisible();
    });

    test('players can be manually assigned and swapped on the tactics pitch', async ({ page }) => {
        await page.goto('/');
        await page.getByRole('button', { name: 'Start New Save' }).click();
        await page.getByRole('button', { name: 'Create Save' }).click();

        await page.locator('#sidebar li', { hasText: 'Tactics' }).first().click();

        // Read full names off the avatar tooltip (not the on-pitch last-name label):
        // with a small first/last name pool, two different squad players can easily
        // share a surname, which would make last-name-only matching ambiguous.
        const getFullName = async (index: number) => {
            const title = await page.locator('.formation-token-avatar').nth(index).getAttribute('title');
            return (title ?? '').split(' (')[0];
        };

        const firstFullName = await getFullName(0);
        const secondFullName = await getFullName(1);
        expect(firstFullName).not.toBe(secondFullName);

        await page.locator('.formation-token-avatar').nth(0).click();
        const picker = page.locator('.modal-content', { hasText: 'Select' });
        await expect(picker).toBeVisible();
        await picker.getByRole('button', { name: secondFullName }).first().click();
        await expect(picker).toBeHidden();

        // The two slots should now have swapped occupants.
        const firstShortName = firstFullName.split(' ').slice(-1)[0];
        const secondShortName = secondFullName.split(' ').slice(-1)[0];
        await expect(page.locator('.formation-token-name').nth(0)).toHaveText(secondShortName);
        await expect(page.locator('.formation-token-name').nth(1)).toHaveText(firstShortName);

        // Resetting restores the engine's own best-XI pick.
        await page.getByRole('button', { name: 'Reset to Best XI' }).click();
    });

    test('scouting and shortlisting works', async ({ page }) => {
        await page.goto('/');
        await page.getByRole('button', { name: 'Start New Save' }).click();
        await page.getByRole('button', { name: 'Create Save' }).click();

        await page.locator('#sidebar li', { hasText: 'Scouting' }).first().click();
        await page.getByRole('button', { name: 'Send Scouts Out' }).click();
        await page.locator('#main-content').getByRole('button', { name: 'Shortlist', exact: true }).first().click();
        // Bidding now lives on the dedicated Shortlist screen.
        await page.locator('#sidebar li', { hasText: 'Shortlist' }).first().click();
        await expect(page.getByRole('button', { name: /Bid|Window closed|No funds/ }).first()).toBeVisible();
    });

    test('coaching screen shows coverage and fills a gap', async ({ page }) => {
        await page.goto('/');
        await page.getByRole('button', { name: 'Start New Save' }).click();
        await page.getByRole('button', { name: 'Create Save' }).click();

        await page.locator('#sidebar li', { hasText: 'Coaching' }).first().click();
        await expect(page.getByRole('heading', { name: 'Coaching', exact: true })).toBeVisible();
        await expect(page.getByText('Coaching posts')).toBeVisible();
        const main = page.locator('#main-content');
        await expect(main.getByText('No coach').first()).toBeVisible();
        await main.getByRole('button', { name: /^Hire / }).first().click();
        await expect(main.getByText(/joins as .* deal/)).toBeVisible();
        await expect(main.getByRole('button', { name: /^Renew/ }).first()).toBeVisible();
    });

    test('staff market shows ratings, personality, traits, and fit', async ({ page }) => {
        await page.goto('/');
        await page.getByRole('button', { name: 'Start New Save' }).click();
        await page.getByRole('button', { name: 'Create Save' }).click();

        await page.locator('#sidebar li', { hasText: 'Staff' }).first().click();
        await expect(page.getByRole('heading', { name: 'Staff Market' })).toBeVisible();
        await expect(page.getByText('Positive traits').first()).toBeVisible();
        await expect(page.getByText('Negative traits').first()).toBeVisible();
        await expect(page.getByText('Ambition').first()).toBeVisible();
        await expect(page.getByText(/Fit score/).first()).toBeVisible();
    });
});
