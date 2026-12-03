"""Real app, four phone sizes; hosted Lovable artwork may be unavailable on localhost."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

ART=Path('../../artifacts');ART.mkdir(parents=True,exist_ok=True)
def navigate(page,path):
    page.evaluate('(path)=>{history.pushState(history.state,"",path);dispatchEvent(new PopStateEvent("popstate",{state:history.state}));}',path)
    page.wait_for_timeout(450)

with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',headless=True)
    count=0
    for width,height in [(360,640),(375,812),(390,844),(430,932)]:
        page=browser.new_page(viewport={'width':width,'height':height});errors=[];missing=[]
        page.on('pageerror',lambda error:errors.append(str(error)))
        page.on('console',lambda message:missing.append(message.text) if '[i18n] missing key' in message.text else None)
        print(f'Testing {width}x{height}',flush=True)
        page.goto('http://127.0.0.1:5194/',wait_until='domcontentloaded')
        page.get_by_role('dialog').wait_for(timeout=30000)
        assert page.get_by_role('radio').count()==10
        confirm=page.locator('.language-confirm');rect=confirm.bounding_box()
        assert rect['y']+rect['height']<=height+1
        assert page.locator('.language-options').evaluate('(n)=>n.scrollWidth<=n.clientWidth+1')
        page.get_by_role('radio',name='English EN').click()
        page.get_by_role('button',name='CONFIRM & PLAY').click()
        page.get_by_role('dialog').wait_for(state='hidden')
        assert page.locator('html').get_attribute('lang')=='en-US'
        navigate(page,'/progress')
        page.locator('.pf-edit').click();page.locator('.pf-pick-grid').get_by_role('button',name='Yuno',exact=True).click()
        assert page.locator('.pf-medal-avatar img').get_attribute('src').endswith('hero-1.png')
        navigate(page,'/')
        assert page.locator('.hud2-avatar img').get_attribute('src').endswith('hero-1.png')
        stage=page.locator('.home-stage').bounding_box()
        assert stage['height']>=height-2
        menu=page.locator('[data-hotspot="nav-wallet"]');button=menu.bounding_box()
        icon=menu.locator('img').bounding_box()
        assert icon['width']<=button['width']+1 and icon['height']<=button['height']+1
        assert page.locator('[data-hotspot="nav-home"]').bounding_box()['height']>icon['height']
        balances=page.evaluate('JSON.parse(localStorage.getItem("idle-rpg:state:v1"))')
        menu.click();page.locator('.virtual-wallet').wait_for()
        assert page.locator('.wallet-balance').count()==2
        assert page.locator('.virtual-wallet button').count()==0
        after=page.evaluate('JSON.parse(localStorage.getItem("idle-rpg:state:v1"))')
        assert after['gold']==balances['gold'] and after['diamonds']==balances['diamonds']
        page.screenshot(path=str(ART/f'wallet-{width}.png'))
        navigate(page,'/heroes')
        page.locator('button[aria-label^="Danteo,"]').click()
        details=page.locator('.hero-details-stage');panel=page.locator('.hero-details-panel')
        assert panel.bounding_box()['height']<details.bounding_box()['height']*.42
        page.locator('.hero-details-tabs').get_by_role('button',name='Skills',exact=True).click()
        assert page.locator('.premium-skill-card').count()==3
        names=page.locator('.premium-skill-card h4').all_text_contents()
        assert len(set(names))==3 and 'Fire' in names[1] and not any('Water' in name for name in names)
        page.screenshot(path=str(ART/f'skills-{width}.png'))
        page.locator('.hero-details-tabs').get_by_role('button',name='Equipment',exact=True).click()
        assert page.locator('.hero-details-resources').count()==0
        assert page.locator('.eqv-back').count()==1
        page.locator('.eqv-panel').evaluate('(n)=>n.scrollTop=n.scrollHeight')
        for action in page.locator('.eqv-actions button').all():
            box=action.bounding_box();assert box['y']+box['height']<=height+1,(width,box)
        page.screenshot(path=str(ART/f'equipment-{width}.png'))
        for route in ['/campaign','/progress','/invites','/summon','/formation','/tower','/arena','/market','/fortune','/arsenal','/ascension/clover-14','/guild']:
            navigate(page,route)
            main=page.locator('main.reference-stage').first
            if main.count():
                assert main.evaluate('(n)=>n.scrollWidth<=n.clientWidth+2'),(width,route,'horizontal overflow')
            if route=='/campaign':
                field=page.locator('.campaign-reference-details').bounding_box();rewards=page.locator('.campaign-afk-idle-rewards').bounding_box()
                page.screenshot(path=str(ART/f'campaign-{width}.png'))
                print({'campaign_field':field,'rewards':rewards},flush=True)
                assert field['y']+field['height']<=rewards['y']+1
                assert page.locator('[data-afk-unit]').count()==5
                for actor in page.locator('[data-afk-unit]').all():
                    box=actor.bounding_box();assert box['y']+box['height']<=field['y']+field['height']-field['height']*.28
            count+=1
        assert not errors,errors
        assert not missing,missing
        page.close()
    browser.close()
    print(json.dumps({'passed_routes':count,'viewports':['360x640','375x812','390x844','430x932'],'avatar_shared':True,'wallet_read_only':True,'language_confirmed':True,'hero_tabs':True,'afk_separated':True,'missing_i18n_keys':0}))
