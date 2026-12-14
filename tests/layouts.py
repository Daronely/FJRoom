"""Check panel anchoring, language, focus, overflow and phone landscape layouts."""
import os
from playwright.sync_api import sync_playwright, expect
url=os.environ.get('FJ_TEST_URL','http://127.0.0.1:3012/')
sizes=[(320,568),(360,720),(390,844),(430,932),(667,375),(768,1024),(1024,700),(1280,720),(1440,900)]
expect.set_options(timeout=25000)
with sync_playwright() as pw:
    b=pw.chromium.launch()
    p=b.new_page(locale='fa-IR',reduced_motion='reduce')
    p.set_default_timeout(45000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(e.name))
    p.goto(url)
    expect(p.locator('#start')).to_be_enabled()
    def fits():
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        for selector in ['.top','#entry','#sound','.sound-body','#modal','#content']:
            outer=p.locator(selector)
            if outer.is_visible():
                overflow=outer.evaluate('e=>e.scrollWidth-e.clientWidth')
                assert overflow<=2,(w,h,lang,selector,overflow)
    for w,h in sizes:
        p.set_viewport_size(dict(width=w,height=h))
        for lang in ['fa','en']:
            p.evaluate('window.scrollTo(0,0)')
            expect(p.locator('html')).to_have_attribute('lang',lang)
            fits()
            p.click('#settings')
            expect(p.locator('#modal')).to_be_hidden()
            for step in ['#filters','#closeSound']:
                button=p.locator('#settings').bounding_box()
                panel=p.locator('#sound').bounding_box()
                assert abs(panel['x']+panel['width']-button['x']-button['width']) < 2
                assert 0<=panel['y']-button['y']-button['height']<18
                assert panel['y']+panel['height']<=h,(w,h,panel)
                fits()
                p.click(step)
            expect(p.locator('#sound')).to_be_hidden()
            p.click('#account')
            expect(p.locator('#email')).to_be_visible()
            fits()
            p.keyboard.press('Escape')
            p.click('#language')
        print('FA + EN',w,h,'passed',flush=True)
    p.emulate_media(reduced_motion='no-preference')
    p.click('#settings')
    assert p.locator('#sound').evaluate("el=>el.getAnimations().some(a=>a.effect.getTiming().duration===510)")
    p.keyboard.press('Escape')
    expect(p.locator('#sound')).to_be_hidden()
    assert not errors,errors
    b.close()
