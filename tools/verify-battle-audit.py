from playwright.sync_api import sync_playwright,expect
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    page=browser.new_page(viewport={'width':1280,'height':720})
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.goto('http://127.0.0.1:5195/battle-audit.html')
    banner=page.locator('.battle-event-banner')
    expect(banner).to_have_text('Kamehameha',timeout=30000)
    expect(page.locator('[data-saiyan-form=ssj]')).to_have_count(1)
    expect(banner).to_have_text('Genki Dama',timeout=15000)
    expect(banner).to_be_visible()
    assert page.locator('.battle-arena-view').bounding_box()['width']>500
    page.wait_for_timeout(700)
    page.screenshot(path='../../../artifacts/battle-audit-genki-name.png')
    expect(page.locator('[data-combat-sprite-effects]')).to_have_count(1)
    assert page.locator('.battle-arena-view [style*="gradient"]').count()==0
    page.wait_for_function("document.body.dataset.battleAudit==='complete'",timeout=15000)
    assert not errors,errors
    print('BATTLE_AUDIT_PASS: real BattleView, enemy/boss spells, Genki Dama label, no CSS attack gradients, SSJ, completion')
    browser.close()
