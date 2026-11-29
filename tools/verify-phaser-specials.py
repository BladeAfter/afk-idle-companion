"""Browser integration: all original twenty specials, variants, cancellation and restore."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    page=browser.new_page(viewport={'width':1280,'height':760})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.goto('http://127.0.0.1:5195/phaser-preview.html')
    cast=page.get_by_role('button',name='Cast',exact=True)
    expect(cast).to_be_enabled(timeout=30000)
    page.evaluate("""() => {
      const factory=Phaser.GameObjects.GameObjectFactory.prototype;
      for(const name of ['graphics','circle','ellipse','triangle','rectangle'])factory[name]=function(){throw new Error('Procedural attack shape: '+name)};
    }""")
    options=page.get_by_label('hero').locator('option').evaluate_all('(els)=>els.map(el=>el.value)')
    layer=page.locator('[data-phaser-specials]')
    tested=[]
    definitions={s['id']:s for s in json.loads(Path('public/combat/assets/dragon-ball/specials.json').read_text(encoding='utf-8'))['skills']}
    for hero,variant in [(h,'default') for h in options]+[('goku','genki-dama'),('majin-boo','cookie')]:
        page.get_by_label('hero').select_option(hero)
        page.get_by_label('variant').select_option(variant)
        cast.click()
        expect(layer).to_have_attribute('data-state','casting')
        if hero=='goku':
            page.wait_for_timeout(350)
            page.screenshot(path=f'../../../artifacts/phaser-integrated-{variant}.png')
        expect(layer).to_have_attribute('data-state','complete',timeout=5000)
        expected_hits=1 if variant!='default' else definitions[hero].get('hits',1)
        assert int(layer.get_attribute('data-hits') or '0')==expected_hits,(hero,variant)
        assert page.locator('[data-combat-body]').evaluate_all('(els)=>els.every(el=>el.style.visibility!=="hidden")')
        tested.append([hero,variant])
    cast.click()
    expect(layer).to_have_attribute('data-state','casting')
    page.get_by_role('button',name='Cancel',exact=True).click()
    expect(layer).to_have_attribute('data-state','cancelled')
    assert page.locator('[data-combat-body]').evaluate_all('(els)=>els.every(el=>el.style.visibility!=="hidden")')
    assert not errors,errors
    print(json.dumps({'engine':page.evaluate('Phaser.VERSION'),'passed':tested,'cancel_restore':True,'procedural_shapes_blocked':True,'errors':errors},indent=2))
    browser.close()
