"""Local smoke test for a verified personal file, using a disposable profile."""
import os
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import course
from playwright.sync_api import sync_playwright


def check(browser, width, height):
    errors = []
    context = browser.new_context(viewport={"width": width, "height": height}, service_workers="block")
    page = context.new_page()
    page.on("pageerror", lambda _: errors.append("reader error"))
    # Exercise both the one-tab and explicitly remembered file paths.
    remember = width == 820
    course.open_reader(page, errors, remember=remember)
    assert page.locator("#dashboard").is_visible()
    page.locator("#language").select_option("zh")
    assert page.locator("body").evaluate("el => el.classList.contains('chinese')")
    page.evaluate("document.getElementById('dataTools').click()")
    page.locator(".editionChoice").wait_for()
    page.keyboard.press("Escape")
    page.reload()
    if remember:
        page.wait_for_selector("body[data-ready=true]", timeout=20000)
        page.evaluate("document.getElementById('dataTools').click()")
        forget = page.locator("#transfer button.forget")
        forget.click()
        forget.wait_for(state="detached")
        page.reload()
        course.after_navigation(page)
    else:
        course.after_navigation(page)
    assert page.locator("#language").input_value() == "zh"
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
    assert not errors, errors[:3]
    context.close()
    print(f"Verified entry, language, storage and re-opening at {width} px.", flush=True)


if __name__ == "__main__":
    with sync_playwright() as pw:
        name = os.environ.get("BIOATLAS_TEST_BROWSER", "chromium")
        browser = {"chromium": pw.chromium, "webkit": pw.webkit, "firefox": pw.firefox}[name].launch()
        for size in ((1360, 900), (820, 1180), (390, 844)):
            check(browser, *size)
        browser.close()
