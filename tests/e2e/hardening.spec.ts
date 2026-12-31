import { test, expect, type Page } from '@playwright/test';

const SAVE_LIST_KEY = 'dynasty-academy-saves';

const freshStart = async (page: Page) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
};

const startNewSave = async (page: Page) => {
    await page.getByRole('button', { name: 'Start New Save' }).click();
    await page.getByRole('button', { name: 'Create Save' }).click();
    await expect(page.locator('#app')).toBeVisible();
};

test.describe('hardening regressions', () => {
    test('an imported save with object metadata cannot crash the load screen', async ({ page }) => {
        await freshStart(page);
        await page.getByRole('button', { name: 'Load Save' }).click();
        const hostile = JSON.stringify({
            slotName: { evil: true },
            summary: { season: { evil: true }, week: [1], balance: 'lots' },
            data: { club: { name: 'Imported FC', squad: [], academy: [] } }
        });
        await page.locator('input[type="file"]').setInputFiles({
            name: 'hostile.dynasty.json', mimeType: 'application/json', buffer: Buffer.from(hostile)
        });
        await expect(page.locator('.save-slot').getByText('Imported FC').first()).toBeVisible();

        // Survives a reload too (the record is persisted in normalized form).
        await page.reload();
        await page.getByRole('button', { name: 'Load Save' }).click();
        await expect(page.locator('.save-slot').getByText('Imported FC').first()).toBeVisible();
    });

    test('a save list poisoned before this fix still renders', async ({ page }) => {
        await page.goto('/');
        await page.evaluate((key) => localStorage.setItem(key, JSON.stringify([
            { id: 'p1', slotName: { evil: 1 }, savedAt: 'x', summary: { season: {} }, data: { club: { name: 'Old FC' } } }
        ])), SAVE_LIST_KEY);
        await page.reload();
        await page.getByRole('button', { name: 'Load Save' }).click();
        await expect(page.locator('.save-slot').getByText('Old FC').first()).toBeVisible();
    });

    test('saving preserves an unreadable save list', async ({ page }) => {
        await freshStart(page);
        await startNewSave(page);
        const saveButton = page.getByRole('button', { name: 'Save', exact: true });
        await saveButton.click();
        await expect(page.locator('.save-message')).toHaveText(/^Saved /);
        const damaged = '{"incomplete":';
        await page.evaluate(({ key, text }) => localStorage.setItem(key, text), { key: SAVE_LIST_KEY, text: damaged });

        await saveButton.click();

        await expect(page.getByText(/existing save list is unreadable/i)).toBeVisible();
        expect(await page.evaluate(key => localStorage.getItem(key), SAVE_LIST_KEY)).toBe(damaged);
    });

    test('saving in one tab does not delete a save made in another tab', async ({ browser }) => {
        const context = await browser.newContext();
        const tabA = await context.newPage();
        await freshStart(tabA);
        const tabB = await context.newPage();
        await tabB.goto('/');

        await startNewSave(tabA);
        await tabA.getByRole('button', { name: 'Save', exact: true }).click();
        await startNewSave(tabB);
        await tabB.getByRole('button', { name: 'Save', exact: true }).click();

        const count = await tabA.evaluate((key) => JSON.parse(localStorage.getItem(key) || '[]').length, SAVE_LIST_KEY);
        expect(count).toBe(2);
        await context.close();
    });

    test('a live match does not follow you into another save', async ({ page }) => {
        page.on('dialog', dialog => dialog.accept());
        await freshStart(page);
        await startNewSave(page);

        const advanceButton = page.locator('.topbar-actions .topbar-button', { hasText: 'Advance Day' });
        const dashboardNav = page.locator('#sidebar li', { hasText: 'Dashboard' }).first();
        const matchdayNav = page.locator('#sidebar li', { hasText: 'Matchday' }).first();
        const matchButton = page.locator('.hero-card button');

        // Advance until the week's fixture can be kicked off.
        for (let i = 0; i < 8; i++) {
            await matchdayNav.click();
            await expect(page.getByRole('heading', { name: 'Matchday' })).toBeVisible();
            if ((await matchButton.innerText()) === 'Play Match') break;
            await dashboardNav.click();
            const openTask = page.locator('.task-item button:not(:has-text("Done"))').first();
            while (await openTask.count() > 0) {
                await openTask.click();
                await dashboardNav.click();
            }
            await advanceButton.click();
        }
        await matchButton.click();
        await expect(page.getByRole('button', { name: /Instant Result/ })).toBeVisible();

        await page.getByRole('button', { name: 'Home', exact: true }).click();
        await startNewSave(page);
        await matchdayNav.click();
        await expect(page.getByRole('heading', { name: 'Matchday' })).toBeVisible();
        await expect(page.getByRole('button', { name: /Instant Result/ })).toHaveCount(0);
    });

    test('modals are dialogs that close on Escape and return focus', async ({ page }) => {
        await freshStart(page);
        await startNewSave(page);

        const calendarButton = page.getByRole('button', { name: /View Calendar/ });
        await calendarButton.click();
        const calendar = page.getByRole('dialog', { name: /\d{4}/ });
        await expect(calendar).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(calendar).toHaveCount(0);
        await expect(calendarButton).toBeFocused();

        // Player profile opens from the keyboard and closes on Escape.
        await page.locator('#sidebar').getByRole('button', { name: 'Squad', exact: true }).click();
        await page.locator('table tbody tr').first().focus();
        await page.keyboard.press('Enter');
        const profile = page.getByRole('dialog');
        await expect(profile).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(profile).toHaveCount(0);
    });

    test('sidebar navigation works from the keyboard', async ({ page }) => {
        await freshStart(page);
        await startNewSave(page);
        const squad = page.locator('#sidebar').getByRole('button', { name: 'Squad', exact: true });
        await squad.focus();
        await page.keyboard.press('Enter');
        await expect(squad).toHaveAttribute('aria-current', 'page');
    });

    test('phone layout: setup form and calendar are fully reachable', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await freshStart(page);
        await page.getByRole('button', { name: 'Start New Save' }).click();

        const homeScroll = await page.evaluate(() => {
            const el = document.getElementById('home-screen');
            return el ? getComputedStyle(el).overflowY : '';
        });
        expect(homeScroll).toBe('auto');
        const create = page.getByRole('button', { name: 'Create Save' });
        await create.scrollIntoViewIfNeeded();
        await create.click();

        await page.getByRole('button', { name: /Menu/ }).click();
        await page.getByRole('button', { name: /View Calendar/ }).click();
        const box = await page.locator('.calendar-modal-content').boundingBox();
        expect(box).not.toBeNull();
        if (box) {
            expect(box.y).toBeGreaterThanOrEqual(0);
            expect(box.y + box.height).toBeLessThanOrEqual(844);
        }
        await expect(page.getByRole('button', { name: 'Close calendar' })).toBeInViewport();
    });

    test('mobile sidebar drawer closes on Escape and returns focus to Menu', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await freshStart(page);
        await startNewSave(page);

        const menuButton = page.getByRole('button', { name: /Menu/ });
        await menuButton.click();
        const drawer = page.getByRole('dialog', { name: 'Navigation menu' });
        await expect(drawer).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(drawer).toHaveCount(0);
        await expect(menuButton).toBeFocused();
    });

    test('imported save with omitted summary and hostile data fields renders and loads safely', async ({ page }) => {
        await freshStart(page);
        await page.getByRole('button', { name: 'Load Save' }).click();
        const hostile = JSON.stringify({
            data: {
                club: { name: 'Resilient FC', academyLevel: { evil: 1 }, squad: [], academy: [] },
                world: { playerTier: 999 }
            }
        });
        await page.locator('input[type="file"]').setInputFiles({
            name: 'hostile-no-summary.dynasty.json', mimeType: 'application/json', buffer: Buffer.from(hostile)
        });
        const slot = page.locator('.save-slot').filter({ hasText: 'Resilient FC' }).first();
        await expect(slot).toBeVisible();
        await slot.locator('.save-slot-load').click();
        await expect(page.locator('#app')).toBeVisible();
    });

    test('uses self-hosted fonts with CSP and zero external Google Fonts links', async ({ page }) => {
        await freshStart(page);
        const googleFontLinks = await page.evaluate(() => document.querySelectorAll('link[href*="fonts.googleapis.com"]').length);
        expect(googleFontLinks).toBe(0);
        const csp = await page.evaluate(() => document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute('content') || '');
        expect(csp).toContain("font-src 'self'");
    });

    test('squad filters, sorting, and accessible compare checkboxes work', async ({ page }) => {
        await freshStart(page);
        await startNewSave(page);
        await page.locator('#sidebar').getByRole('button', { name: 'Squad', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'First Team Squad' })).toBeVisible();

        const firstCompare = page.locator('table tbody input[type="checkbox"]').first();
        await expect(firstCompare).toHaveAttribute('aria-label', /^Compare /);

        const allCount = await page.locator('table tbody tr').count();
        await page.getByRole('group', { name: 'Filter squad by position' }).getByRole('button', { name: 'GK' }).click();
        const gkCount = await page.locator('table tbody tr').count();
        expect(gkCount).toBeGreaterThan(0);
        expect(gkCount).toBeLessThan(allCount);

        await page.getByLabel('Sort squad players').selectOption('skill');
        await page.getByRole('group', { name: 'Filter squad by position' }).getByRole('button', { name: /^All / }).click();
        expect(await page.locator('table tbody tr').count()).toBe(allCount);
    });

    test('phone layout has zero horizontal overflow on Tactics, Squad, Finances, Competitions, and PlayerModal', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await freshStart(page);
        await startNewSave(page);

        const checkNoOverflow = async (label: string) => {
            const overflow = await page.evaluate(() => ({
                scrollWidth: document.documentElement.scrollWidth,
                innerWidth: window.innerWidth
            }));
            expect(overflow.scrollWidth, `${label} overflowed`).toBeLessThanOrEqual(overflow.innerWidth + 1);
        };

        for (const [navName, heading] of [
            ['Tactics', 'Tactics'],
            ['Squad', 'First Team Squad'],
            ['Finances', 'Finances'],
            ['Cups & Europe', 'Competitions']
        ] as const) {
            await page.getByRole('button', { name: /Menu/ }).click();
            await page.locator('#sidebar').getByRole('button', { name: navName, exact: true }).click();
            await expect(page.getByRole('heading', { name: heading })).toBeVisible();
            await checkNoOverflow(navName);
        }

        await page.getByRole('button', { name: /Menu/ }).click();
        await page.locator('#sidebar').getByRole('button', { name: 'Squad', exact: true }).click();
        await page.locator('table tbody tr').first().click();
        await expect(page.locator('.player-modal-content')).toBeVisible();
        await checkNoOverflow('PlayerModal');
    });

    test('quick search (Ctrl+K) navigates to screens and opens players', async ({ page }) => {
        await freshStart(page);
        await startNewSave(page);

        await page.keyboard.press('Control+k');
        const dialog = page.getByRole('dialog', { name: 'Quick Search' });
        await expect(dialog).toBeVisible();
        const input = dialog.getByLabel('Quick search screens and players');
        await input.fill('Finances');
        await page.keyboard.press('Enter');
        await expect(dialog).toHaveCount(0);
        await expect(page.getByRole('heading', { name: 'Finances' })).toBeVisible();

        // Grab a squad player name, then open via Ctrl+K
        await page.locator('#sidebar').getByRole('button', { name: 'Squad', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'First Team Squad' })).toBeVisible();
        const firstPlayerName = (await page.locator('table tbody tr').first().locator('td').nth(1).locator('span').first().innerText()).trim();
        await page.keyboard.press('Control+k');
        await expect(dialog).toBeVisible();
        await input.fill(firstPlayerName);
        await dialog.getByRole('option', { name: new RegExp(firstPlayerName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).first().click();
        await expect(page.getByRole('dialog').filter({ hasText: firstPlayerName })).toBeVisible();
        await page.keyboard.press('Escape');
    });

    test('scouting respects fog-of-war when opening rough scout reports', async ({ page }) => {
        await freshStart(page);
        await startNewSave(page);

        await page.locator('#sidebar').getByRole('button', { name: 'Scouting', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Scouting', exact: true })).toBeVisible();
        await page.getByRole('button', { name: 'Send Scouts Out' }).click();
        await expect(page.locator('table tbody tr').first()).toBeVisible();
        await page.locator('table tbody tr').first().click();

        const modal = page.locator('.player-modal-content');
        await expect(modal).toBeVisible();
        await expect(modal.getByText(/SCOUTING \d\/3/)).toBeVisible();
        await expect(modal.getByText('Unknown').first()).toBeVisible();
    });

    test('calendar displays transfer window milestone deadlines', async ({ page }) => {
        await freshStart(page);
        await startNewSave(page);

        await page.getByRole('button', { name: /View Calendar/ }).click();
        const calendar = page.getByRole('dialog', { name: /\d{4}/ });
        await expect(calendar).toBeVisible();
        // Week 1 opens on Monday 31 August 2026; Week 5 closes on Sunday 4 October 2026.
        await expect(calendar.getByText('Summer opens')).toBeVisible();
        await calendar.getByRole('button', { name: 'Next month' }).click();
        await calendar.getByRole('button', { name: 'Next month' }).click();
        await expect(calendar.getByText('Summer closes')).toBeVisible();
        await expect(calendar.getByText(/Windows & Club Deadlines/)).toBeVisible();
    });

    test('legacy screen shows Club Museum and Manager Career tabs', async ({ page }) => {
        await freshStart(page);
        await startNewSave(page);

        await page.locator('#sidebar').getByRole('button', { name: 'Legacy & History', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Legacy & History' })).toBeVisible();

        await page.getByRole('tab', { name: 'Club Museum' }).click();
        await expect(page.getByRole('heading', { name: 'Prestige Milestones' })).toBeVisible();
        await expect(page.getByRole('heading', { name: 'Academy DNA Identity' })).toBeVisible();

        await page.getByRole('tab', { name: 'Manager Career' }).click();
        await expect(page.getByRole('heading', { name: 'Seasons Completed' })).toBeVisible();
        await expect(page.getByRole('heading', { name: 'Reputation timeline' })).toBeVisible();
    });

    test('mode guide modal opens from sidebar and closes on Escape', async ({ page }) => {
        await freshStart(page);
        await startNewSave(page);

        await page.locator('#sidebar').getByRole('button', { name: 'Guide', exact: true }).click();
        const guide = page.getByRole('dialog', { name: "Manager's Guide" });
        await expect(guide).toBeVisible();
        await expect(guide.getByText(/Ctrl\+K/)).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(guide).toHaveCount(0);
    });

    test('academy view renders Academic Welfare monitor', async ({ page }) => {
        await freshStart(page);
        await startNewSave(page);

        await page.locator('#sidebar').getByRole('button', { name: 'Academy', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Youth Academy' })).toBeVisible();
        await expect(page.getByRole('heading', { name: 'Academic Welfare' })).toBeVisible();
    });
});
