from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = 'http://127.0.0.1:5195/summon-result-preview.html'
ARTIFACTS = Path('../../artifacts')
ARTIFACTS.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome', headless=True, args=['--enable-unsafe-swiftshader'])
    for width, height in [(390, 844), (360, 640), (412, 915), (1440, 900)]:
        page = browser.new_page(viewport={'width': width, 'height': height})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(BASE)
        page.wait_for_timeout(1200)
        stage = page.get_by_role('dialog').bounding_box()
        button = page.get_by_role('button')
        assert button.count() == 1
        assert page.get_by_role('link').count() == 0
        box = button.bounding_box()
        assert abs(box['width'] / stage['width'] - .55) < .01
        assert abs(box['x'] + box['width'] / 2 - stage['x'] - stage['width'] / 2) < 1
        assert box['height'] >= 48
        assert box['y'] + box['height'] < stage['y'] + stage['height']
        assert page.get_by_role('dialog').get_attribute('data-rarity') == 'ur'
        assert page.locator('.summon-reveal-stars span').count() == 5
        assert page.locator('[data-sprite-asset]').get_attribute('data-sprite-asset').endswith('hero-119.png')
        assert page.locator('.summon-result-stage').evaluate('(n)=>getComputedStyle(n).backgroundImage').find('reveal-chamber.png') >= 0
        page.screenshot(path=str(ARTIFACTS / f'summon-reveal-{width}.png'))
        button.press('Enter')
        assert page.locator('body').get_attribute('data-confirmed') == 'true'
        assert not errors, errors
        page.close()
    page = browser.new_page(viewport={'width': 390, 'height': 844})
    for count in [10, 100]:
        page.goto(BASE + f'?count={count}')
        assert page.get_by_role('listitem').count() == count
        page.get_by_role('listitem').last.scroll_into_view_if_needed()
        assert page.get_by_role('button').count() == 1
        assert page.get_by_role('button').is_visible()
        page.get_by_role('button').click()
        assert page.locator('body').get_attribute('data-confirmed') == 'true'
    page.goto(BASE + '?locale=es-ES&hero=bc-asta')
    page.get_by_role('button', name='Aceptar').wait_for()
    assert page.get_by_role('dialog').get_attribute('data-rarity') == 'lr'
    page.wait_for_timeout(1000)
    page.screenshot(path=str(ARTIFACTS / 'summon-reveal-lr-es.png'))
    browser.close()
    print('PASS: 4 resolutions, original Pan art/UR/stars, centered single action, keyboard confirmation, 10/100 results, Spanish and LR presentation')
