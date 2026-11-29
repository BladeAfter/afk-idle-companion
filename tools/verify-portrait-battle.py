from playwright.sync_api import sync_playwright,expect
import json
with sync_playwright() as pw:
 browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 reports=[]
 for width,height in [(390,844),(412,915),(360,800),(1280,720)]:
  page=browser.new_page(viewport={'width':width,'height':height},has_touch=True)
  errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
  page.goto('http://127.0.0.1:5195/portrait-battle.html?battleLayout=portrait')
  expect(page.locator('[data-combat-unit]')).to_have_count(10)
  page.wait_for_timeout(1800)
  arena=page.locator('[data-battle-layout=portrait]').bounding_box()
  assert abs(arena['height']-height)<2,arena
  assert arena['width']<=width+1 and arena['height']>arena['width'],arena
  assert page.locator('.rotate-overlay').count()==0
  for cls in ['.battle-hud-menu','.battle-hud-speed']:
   box=page.locator(cls).bounding_box();assert box['height']>=43 and box['width']>=43,box
  page.locator('.battle-hud-speed').click();expect(page.locator('.battle-hud-speed')).to_contain_text('x2')
  page.locator('.battle-hud-menu').click();expect(page.locator('.battle-pause-menu')).to_be_visible()
  page.locator('.battle-pause-menu button').first.click();expect(page.locator('.battle-pause-menu')).to_have_count(0)
  page.wait_for_timeout(1500)
  page.screenshot(path=f'../../../artifacts/portrait-battle-{width}x{height}.png')
  assert not errors,errors
  reports.append({'width':width,'height':height,'portrait_stage':arena,'units':10,'speed_pause':True,'errors':errors});page.close()
 browser.close();print(json.dumps(reports,indent=2))
