import asyncio
from playwright.async_api import async_playwright
import os

async def run():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        page = await browser.new_page(viewport={'width': 1280, 'height': 720})

        try:
            print("Navigating to app...")
            await page.goto('http://localhost:4173', timeout=15000)

            # Go to Academy
            await page.get_by_role("listitem").filter(has_text="Academy").click()
            await asyncio.sleep(1)

            # Count players in academy table
            academy_rows = await page.locator("table tbody tr").count()
            print(f"Academy players: {academy_rows}")

            # Promote first player
            await page.get_by_role("button", name="Promote").first.click()
            await asyncio.sleep(1)

            # Count again
            new_academy_rows = await page.locator("table tbody tr").count()
            print(f"Academy players after promotion: {new_academy_rows}")

            # Go to Squad
            await page.get_by_role("listitem").filter(has_text="Squad").click()
            await asyncio.sleep(1)
            squad_rows = await page.locator("table tbody tr").count()
            print(f"Squad players: {squad_rows}")

            if new_academy_rows < academy_rows and squad_rows > 20: # Assuming 20 initial
                print("Promotion verified!")
            else:
                print("Promotion verification failed or unexpected counts.")

        except Exception as e:
            print(f"Error during verification: {e}")

        await browser.close()

if __name__ == "__main__":
    asyncio.run(run())
