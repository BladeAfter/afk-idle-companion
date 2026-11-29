"""Run against the isolated combat preview (port 5195). Requires Playwright."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    reports=[]
    for width,height in [(1280,720),(844,390),(390,844)]:
        page=browser.new_page(viewport={'width':width,'height':height})
        errors=[]
        page.on('pageerror',lambda error:errors.append(str(error)))
        page.goto('http://127.0.0.1:5195/combat-preview.html')
        page.wait_for_function("document.querySelectorAll('canvas[data-renderer=webgl]').length===10")
        page.wait_for_function("document.querySelectorAll('[data-saiyan-form=ssj]').length===2")
        page.wait_for_function("Array.from(document.images).filter(i=>i.src.includes('/form-')).length===2 && Array.from(document.images).every(i=>i.complete && i.naturalWidth>0)")
        page.wait_for_timeout(500)
        assert page.locator('canvas[data-renderer=webgl]').count()==10
        assert page.locator('canvas').count()==12
        assert not errors,errors
        reports.append({'width':width,'height':height,'articulated_actors':10,'auras':2,'automatic_transformation':True,'errors':errors})
        page.close()
    browser.close()
    print(json.dumps(reports,indent=2))
