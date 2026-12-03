"""Exercise the real language gate and profile selector in isolated phone viewports."""
from playwright.sync_api import sync_playwright

URL = "http://127.0.0.1:5195/tools/language-preview.html"
LOCALES = ["en-US", "pt-BR", "es-ES", "ru-RU", "tr-TR", "fa-IR", "de-DE", "fr-FR", "id-ID", "ar-SA"]

with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", headless=True)
    results = []
    for width, height in [(360, 640), (390, 844), (430, 932)]:
        page = browser.new_page(viewport={"width": width, "height": height})
        page.goto(URL, wait_until="domcontentloaded")
        page.get_by_role("dialog").wait_for()
        radios = page.get_by_role("radio")
        assert radios.count() == 10
        original_lang = page.locator("html").get_attribute("lang")
        for index, code in enumerate(LOCALES):
            radios.nth(index).click()
            palace = page.locator(".language-palace")
            direction = "rtl" if code in ("fa-IR", "ar-SA") else "ltr"
            page.wait_for_function("([index, direction]) => { const d=document.querySelector('.language-palace'); const r=[...document.querySelectorAll('[role=radio]')]; return d?.dir===direction && r[index]?.getAttribute('aria-checked')==='true' }", arg=[index, direction])
            assert page.locator("html").get_attribute("lang") == original_lang
            footer = page.locator(".language-confirm").bounding_box()
            assert footer["x"] >= 0 and footer["x"] + footer["width"] <= width + 1
            assert footer["y"] + footer["height"] <= height + 1
        radios.nth(0).click()
        page.get_by_role("button", name="CONFIRM & PLAY").click()
        page.get_by_role("dialog").wait_for(state="detached")
        assert page.locator("html").get_attribute("lang") == "en-US"
        assert page.locator("#root").inner_text().find("en-US") >= 0
        page.locator(".language-profile-button").click()
        page.get_by_role("dialog").wait_for()
        page.get_by_role("radio").nth(9).click()
        page.locator(".language-cancel").click()
        assert page.locator("html").get_attribute("lang") == "en-US"
        assert "en-US" in page.locator("#root").inner_text()
        results.append(f"{width}x{height}")
        page.close()
    browser.close()
    print({"viewports": results, "locales": len(LOCALES), "rtl": True, "preview_before_confirm": True, "cancel_keeps_choice": True})
