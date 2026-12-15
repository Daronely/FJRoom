"""English LTR layout at phone, tablet and desktop widths."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
url=os.environ.get('FJ_TEST_URL','http://127.0.0.1:3012/')
out=Path(os.environ['FJ_SHOTS'])
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    p=browser.new_page(locale='en-US',reduced_motion='reduce')
    p.goto(url)
    expect(p.locator('#start')).to_be_enabled(timeout=30000)
    if p.locator('html').get_attribute('lang')!='en':p.click('#language')
    expect(p.locator('html')).to_have_attribute('dir','ltr')
    def check(name):
        issues=p.evaluate("""()=>{
          const bad=[];
          if(document.documentElement.scrollWidth>innerWidth)bad.push('page');
          for(const e of document.querySelectorAll('button,.console,#title,.tool-card small,.caption,.presets strong,.studio-head h2')){
           if(!e.getClientRects().length||e.closest('[hidden]'))continue;
           const r=e.getBoundingClientRect();
           if(r.x < -1||r.right>innerWidth+1||e.scrollWidth>e.clientWidth+3||e.scrollHeight>e.clientHeight+3)bad.push([e.id||e.className,Math.round(r.x),Math.round(r.right),e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight]);
          }return bad;
        }""")
        assert not issues,(name,issues)
        p.screenshot(path=out/f'en-{width}-{name}.png',animations='disabled',full_page=True)
    for width,height in [(320,640),(390,844),(820,920),(1280,800),(1440,900)]:
        p.set_viewport_size({'width':width,'height':height})
        for mode in ('dark','light'):
            p.click('#theme');p.click('#'+mode+'Mode');p.click('#close')
            p.evaluate('scrollTo(0,0)');check(mode)
            p.click('#template');check(mode+'-presets');p.click('#close')
            p.click('#join');check(mode+'-join');p.click('#create')
        print(width,'English lobby, templates, join OK')
    p.fill('#name','Jamie');p.click('#start')
    expect(p.locator('#room')).to_be_visible(timeout=25000)
    for width,height in [(320,640),(390,844),(1280,800)]:
        p.set_viewport_size({'width':width,'height':height})
        p.click('#moreTools');check('tools')
        for view in ['journal','captions','watch','sessionZip','effects']:
            p.click('#'+view)
            if view=='journal':expect(p.locator('#journalText')).to_be_visible()
            check(view);p.click('#backTools')
        p.click('#closeStudio')
        print(width,'English tool panels OK')
    p.click('#hangup');p.click('#content .primary')
    browser.close()
