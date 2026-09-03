import asyncio
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        page = await browser.new_page(viewport={"width": 1280, "height": 800})
        await page.goto("http://localhost:3000")
        await page.wait_for_timeout(2000)

        # Click Squad nav link
        squad_nav = await page.query_selector("button:has-text('Squad')")
        if squad_nav:
            await squad_nav.click()
            await page.wait_for_timeout(1000)

        # Click first player card to open PlayerModal
        player_card = await page.query_selector(".card")
        if player_card:
            await player_card.click()
            await page.wait_for_timeout(1000)

        await page.screenshot(path="/home/jules/verification/screenshots/lifecycle_verification.png")
        await browser.close()

asyncio.run(main())
