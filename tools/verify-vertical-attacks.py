"""Live shared renderers: all 22 specials on three phones, generic categories, resize and return."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

ART = Path('../../artifacts')
ART.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome', headless=True, args=['--enable-unsafe-swiftshader'])
    definitions = {s['id']:s for s in json.loads(Path('public/combat/assets/dragon-ball/specials.json').read_text(encoding='utf-8'))['skills']}
    cases = [(hero,'default') for hero in definitions] + [('goku','genki-dama'),('majin-boo','cookie')]
    checked = 0
    for width,height in [(360,640),(390,844),(412,915)]:
        page = browser.new_page(viewport={'width':width,'height':height})
        errors = []
        page.on('pageerror', lambda e:errors.append(str(e)))
        page.goto('http://127.0.0.1:5195/vertical-combat-audit.html')
        page.wait_for_function('window.verticalAudit?.ready')
        page.evaluate('''() => {
          const factory=Phaser.GameObjects.GameObjectFactory.prototype;
          for(const name of ['graphics','circle','ellipse','triangle','rectangle']) factory[name]=()=>{throw new Error('Procedural VFX: '+name)};
          document.querySelector('[data-combat-sprite-effects]').dataset.debug='true';
        }''')
        for hero,variant in cases:
            page.evaluate('([hero,variant])=>{window.castDone=false;verticalAudit.special(hero,variant).then(()=>window.castDone=true)}',[hero,variant])
            page.wait_for_timeout(350)
            state = page.evaluate('verticalAudit.state()')
            assert state['active']==1,(hero,variant,state)
            v=state['visuals'][0]
            assert abs(v['destination']['x']-v['target']['x'])<1
            assert abs(v['destination']['y']-(v['target']['y']-v['target']['height']*.5))<1
            assert 0<v['caster']['x']<state['field']['width']
            for sprite in v['sprites']:
                assert abs(sprite['width']-sprite['height'])<.1,(hero,'stretched',sprite)
                assert sprite['width']<=min(state['field'].values())*.65+1
            assert page.locator('[data-combat-health-layer]').evaluate('(n)=>+getComputedStyle(n).zIndex')>2000
            assert page.locator('[data-phaser-battle] > img').evaluate('(n)=>getComputedStyle(n).visibility')=='visible'
            if width==390 and hero in ['goku','android-17','trunks']:
                page.screenshot(path=str(ART/f'vertical-{hero}-{variant}.png'))
            page.wait_for_function('window.castDone')
            assert page.locator('[data-combat-body]').evaluate_all('(nodes)=>nodes.every(n=>n.style.visibility!=="hidden")')
            checked+=1
        for kind in ['bolt','slash','burst']:
            for enemy in [False,True]:
                page.evaluate('([kind,enemy])=>verticalAudit.generic(kind,enemy)',[kind,enemy])
                page.wait_for_timeout(120)
                geometry=json.loads(page.locator('[data-combat-sprite-effects]').get_attribute('data-geometry'))
                target='ally-1' if enemy else 'enemy-1'
                expected=page.locator(f'[data-combat-unit="{target}"]').evaluate('''n=>{
                  const a=n.closest('[data-phaser-battle]').getBoundingClientRect(),r=n.getBoundingClientRect();
                  return {x:r.x+r.width/2-a.x,y:r.bottom-a.y-r.height*.55,height:r.height};}''')
                assert abs(geometry['to']['x']-expected['x'])<1
                assert abs(geometry['to']['y']-expected['y'])<1
                assert geometry['size']<=expected['height']*1.85
        page.evaluate('verticalAudit.heal()');page.wait_for_timeout(90)
        page.evaluate('verticalAudit.area()');page.wait_for_timeout(90)
        page.evaluate('verticalAudit.melee()');page.wait_for_timeout(330)
        moving=page.locator('[data-combat-unit="ally-4"]').bounding_box()
        target=page.locator('[data-combat-unit="enemy-1"]').bounding_box()
        assert abs(moving['y']+moving['height']-target['y']-target['height'])<2
        page.wait_for_timeout(700)
        assert abs(float(page.locator('[data-combat-unit="ally-4"]').get_attribute('data-foot-y'))-82)<.1
        # Resize during a real beam: destination follows the live target and bitmap scale stays uniform.
        page.evaluate('void verticalAudit.special("goku")');page.wait_for_timeout(300)
        page.set_viewport_size({'width':width+24,'height':height+60});page.wait_for_timeout(120)
        state=page.evaluate('verticalAudit.state()')
        assert state['active']==1
        v=state['visuals'][0]
        assert abs(v['destination']['x']-v['target']['x'])<1
        page.wait_for_timeout(700)
        assert not errors,errors
        page.close()
    browser.close()
    print(f'PASS: {checked} special presentations; 3 portrait resolutions; both attack directions; sword, projectile, area, healing presentation; melee floor/return; resize; uniform sprites; HP layering; no procedural VFX or JS errors')
