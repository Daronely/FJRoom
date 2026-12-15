"""Viewport sweep for the entire More menu and direct actions."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
url=os.getenv('FJ_TEST_URL','http://127.0.0.1:3012/')
out=Path(os.environ['FJ_SHOTS'])
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    p=browser.new_page(locale='en-US',viewport={'width':320,'height':600},reduced_motion='reduce')
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)[:140]))
    p.goto(url)
    expect(p.locator('#start')).to_be_enabled(timeout=30000)
    p.fill('#name','Nora')
    p.click('#start')
    expect(p.locator('#room')).to_be_visible()
    def check(view):
        bad=p.evaluate("""()=>{
          const issues=[];
          if(document.documentElement.scrollWidth>innerWidth+1)issues.push('viewport');
          for(const e of document.querySelectorAll('#studio,#studio button,#room .studio-tools button,#studio select,#studio input')){
            if(e.closest('[hidden]')||!e.getClientRects().length)continue;
            const r=e.getBoundingClientRect();
            if(r.x < -1||r.right>innerWidth+1||e.scrollWidth>e.clientWidth+3)issues.push([e.id||e.className,Math.round(r.x),Math.round(r.right),e.scrollWidth-e.clientWidth]);
          }return issues;
        }""")
        if bad:errors.append((width,lang,view,bad))
    for lang,width,height in [('en',320,600),('fa',360,720),('en',390,844),('en',768,1024),('en',1024,720),('fa',1024,730),('en',1440,900)]:
        p.set_viewport_size({'width':width,'height':height})
        if p.locator('html').get_attribute('lang')!=lang:p.click('#language')
        assert p.locator('#react').evaluate('''e=>{
            const r=e.getBoundingClientRect();
            return r.width===r.height && r.width>=38 && getComputedStyle(e).borderRadius==='50%';
        }'''),(lang,width)
        p.click('#moreTools')
        check('more')
        for view in ['board','notes','games','focus','party','poll','diagnostics','journal','effects','watch','captions','sessionZip']:
            p.click('#'+view)
            if view=='board':
                expect(p.locator('#paper')).to_be_visible()
                if width==320:
                    p.click('#expandBoard');check('expanded')
                    p.set_viewport_size({'width':650,'height':350});check('landscape')
                    p.click('#expandBoard')
                    p.set_viewport_size({'width':width,'height':height})
            if view=='notes':expect(p.locator('#editor')).to_be_visible()
            if view=='journal':expect(p.locator('#journalText')).to_be_visible()
            if view=='effects':
                p.emulate_media(reduced_motion='no-preference')
                p.hover('#fx-sparkle')
                p.wait_for_timeout(350)
                assert p.locator('.fx-grid button').evaluate_all('''pads=>pads.length===4 && pads.every(pad=>{
                    const r=pad.querySelector("span").getBoundingClientRect();
                    return [...pad.querySelectorAll('i')].every(bar=>{
                        const b=bar.getBoundingClientRect();
                        return b.top>=r.top && b.bottom<=r.bottom && b.left>=r.left && b.right<=r.right;
                    });
                })'''),(lang,width,'waveform overflow')
                p.emulate_media(reduced_motion='reduce')
            check(view)
            p.click('#backTools')
        for view in ['filesTool','screenTool']:
            p.click('#'+view);check(view)
        p.click('#closeStudio')
        print(lang,width,'checked',str(errors)[:420])
    p.click('#hangup');p.click('#content .primary')
    expect(p.locator('#lobby')).to_be_visible()
    assert not errors,errors
    browser.close()
