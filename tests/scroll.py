"""Regression test for a moving glass edge across tall forms with a local fake user."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright,expect
from fixture_accounts import register,url

out=Path(os.environ['FJ_SHOTS'])
with sync_playwright() as playwright:
    browser=playwright.chromium.launch()
    for mobile,width,height in [(True,360,555),(False,1280,510)]:
        p=browser.new_page(locale='fa-IR',viewport={'width':width,'height':height},is_mobile=mobile,has_touch=mobile,reduced_motion='reduce')
        p.goto(url)
        register(p,'Roya')
        for mode in ('dark','light'):
            p.click('#theme')
            p.click('#'+mode+'Mode')
            p.click('#close')
            for trigger in ['#account','#pro','#roomOptions','#author','#theme','#contacts','#help']:
                p.click(trigger)
                expect(p.locator('#modal')).to_be_visible()
                if trigger=='#contacts':p.wait_for_selector('#content .results>*')
                frame=p.locator('#modal')
                body=p.locator('#content')
                close=p.locator('#close')
                bounds=frame.bounding_box()
                top=close.bounding_box()
                assert body.evaluate('e=>e.scrollTop')==0
                if trigger=='#account':
                    expect(p.locator('.delete-account')).to_be_visible()
                    assert body.evaluate('el=>el.scrollHeight>el.clientHeight')
                    if not mobile:
                        body.hover()
                        p.mouse.wheel(0,1200)
                        p.wait_for_function("document.getElementById('content').scrollTop>0")
                body.evaluate('el=>el.scrollTo(0,el.scrollHeight)')
                assert frame.evaluate("el=>el.scrollTop===0 && getComputedStyle(el,'::before').content==='none'")
                assert close.bounding_box()==top and bounds==frame.bounding_box(),(width,mode,trigger,top,close.bounding_box(),bounds,frame.bounding_box())
                assert body.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
                if trigger=='#account':
                    expect(p.locator('.delete-account')).to_be_in_viewport(ratio=1)
                    p.screenshot(path=out/f'profile-{width}-{mode}.png')
                close.click()
            p.click('#settings')
            p.click('#filters')
            p.evaluate("""()=>{
              for (let n of document.querySelectorAll('.sound-scroll,.sound-body')) n.scrollTop=n.scrollHeight
            }""")
            assert p.locator('#sound').evaluate("e=>e.scrollTop===0")
            expect(p.locator('#closeSound')).to_be_in_viewport()
            p.click('#closeSound')
            print('Stable edges and reachable controls',width,mode)
            p.click('#language')
        p.close()
    browser.close()
