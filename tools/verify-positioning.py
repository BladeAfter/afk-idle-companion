"""Measure actual rendered soles, HP and shadows against the proportional ground anchors."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
metrics=json.loads(Path('src/game/heroes/spriteGrounding.json').read_text())
with sync_playwright() as pw:
 browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 reports=[]
 for width,height in [(1280,720),(1920,1080),(844,390),(915,412),(1024,768),(2560,1080)]:
  page=browser.new_page(viewport={'width':width,'height':height});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto('http://127.0.0.1:5195/position-preview.html'+('?mirror=1' if width==1280 else ''));page.wait_for_timeout(1400)
  for animation in [False,True]:
   if animation:page.get_by_role('button',name='Animation',exact=True).click();page.wait_for_timeout(150)
   data=page.evaluate('''(metrics)=>{
    const arena=document.querySelector('.battle-arena-view').getBoundingClientRect();
    return Array.from(document.querySelectorAll('[data-combat-unit]')).map(unit=>{
     const u=unit.getBoundingClientRect(),art=unit.querySelector('[data-grounded-sprite]'),raw=art.querySelector('[data-sprite-raw]').getBoundingClientRect(),m=metrics[art.dataset.spriteAsset.split('/').at(-1)],hp=unit.querySelector('.battle-unit-hp').getBoundingClientRect(),shadow=unit.querySelector('[data-combat-shadow]').getBoundingClientRect();
     const flipped=unit.querySelector('[data-combat-body]').style.transform.includes('scaleX(-1)');
     const x=raw.left+(flipped?1-m.foot[0]:m.foot[0])*raw.width,y=raw.top+m.foot[1]*raw.height;
     return {id:unit.dataset.combatUnit,footX:x,footY:y,groundX:u.left+u.width/2,groundY:u.bottom,size:u.height,flying:m.flying,hpX:hp.left+hp.width/2,hpBottom:hp.bottom,top:u.top,shadowY:shadow.top+shadow.height/2,x:Number(unit.dataset.footX),y:Number(unit.dataset.footY),z:Number(unit.style.zIndex),arenaWidth:arena.width};
    });
   }''',metrics)
   assert len(data)==10
   for d in data:
    assert abs(d['hpX']-d['groundX'])<1.5,d
    assert abs(d['shadowY']-d['groundY'])<1.5,d
    assert abs(d['footX']-d['groundX'])<max(2,d['size']*.09),d
    if not d['flying']:assert abs(d['footY']-d['groundY'])<2,d
    else:assert d['groundY']-d['footY']>d['size']*.04,d
    assert d['hpBottom']<d['top'],d
    assert d['z']==round(d['y']*10),d
    assert d['arenaWidth']>100
   assert not errors,errors
  page.screenshot(path=f'../../../artifacts/positioning-{width}x{height}.png');reports.append({'width':width,'height':height,'units':10,'sole_hp_shadow_checks':True,'errors':errors});page.close()
 browser.close();print(json.dumps(reports,indent=2))
