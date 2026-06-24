import asyncio
from playwright.async_api import async_playwright
import os

async def run():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        # Create a directory for screenshots if it doesn't exist
        os.makedirs('/home/jules/verification/screenshots', exist_ok=True)

        page = await browser.new_page(viewport={'width': 1280, 'height': 720})

        # Go to the local dev server
        try:
            print("Navigating to app...")
            await page.goto('http://localhost:4173', timeout=15000)
            # Wait for the sidebar ID
            await page.wait_for_selector('#sidebar', timeout=10000)
            print("Dashboard loaded.")
            await page.screenshot(path='/home/jules/verification/screenshots/dynasty_dashboard_v2.png')

            # Try to click Squad
            print("Clicking Squad...")
            await page.get_by_role("listitem").filter(has_text="Squad").click()
            await asyncio.sleep(1)
            await page.screenshot(path='/home/jules/verification/screenshots/dynasty_squad_v2.png')

            # Click a player to see modal
            print("Opening player modal...")
            await page.locator("table tbody tr").first.click()
            await asyncio.sleep(1)
            await page.screenshot(path='/home/jules/verification/screenshots/dynasty_player_modal_v2.png')

            # Close modal by clicking outside
            print("Closing modal...")
            await page.mouse.click(10, 10)
            await asyncio.sleep(1)

            # Verify modal closed
            modal_count = await page.locator(".modal").count()
            print(f"Modals open: {modal_count}")

            # Click Advance Week
            print("Advancing week...")
            await page.get_by_role("button", name="Advance Week").click()
            await asyncio.sleep(1)
            await page.screenshot(path='/home/jules/verification/screenshots/dynasty_after_advance_v2.png')

            print("Verification screenshots captured successfully.")

        except Exception as e:
            print(f"Error during verification: {e}")
            await page.screenshot(path='/home/jules/verification/screenshots/dynasty_error_state_v2.png')

        await browser.close()

if __name__ == "__main__":
    asyncio.run(run())
