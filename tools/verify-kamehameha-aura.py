"""Regression: illustrated beam, SSJ aura on the active Phaser caster, mobile/desktop."""
from playwright.sync_api import sync_playwright,expect
import json

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    results=[]
    for width,height in [(1280,760),(844,390)]:
        page=browser.new_page(viewport={'width':width,'height':height})
        errors=[]
        page.on('pageerror',lambda error:errors.append(str(error)))
        page.goto('http://127.0.0.1:5195/phaser-preview.html')
        button=page.get_by_role('button',name='Cast',exact=True)
        expect(button).to_be_enabled(timeout=30000)
        layer=page.locator('[data-phaser-specials]')
        for hero in ['goku','vegeta']:
            page.get_by_label('hero').select_option(hero)
            button.click()
            expect(layer).to_have_attribute('data-state','casting')
            expect(layer).to_have_attribute('data-aura-count','1')
            if hero=='goku':
                expect(layer).to_have_attribute('data-beam-renderer','sprite-atlas')
                page.wait_for_timeout(350)
                page.screenshot(path=f'../../../artifacts/kamehameha-aura-{width}.png')
            expect(layer).to_have_attribute('data-state','complete',timeout=5000)
        assert not errors,errors
        results.append({'width':width,'height':height,'sprite_beam':True,'goku_vegeta_auras':True,'errors':errors})
        page.close()
    browser.close()
    print(json.dumps(results,indent=2))
