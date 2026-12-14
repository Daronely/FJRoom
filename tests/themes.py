"""Both locales, palettes and modes. Check layout, text contrast on press and glass panels."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
url=os.environ.get('FJ_TEST_URL','http://127.0.0.1:3012/')
out=Path(os.environ['FJ_SHOTS'])
expect.set_options(timeout=30000)
with sync_playwright() as pw:
    b=pw.chromium.launch()
    p=b.new_page(viewport={'width':1280,'height':820},reduced_motion='reduce',locale='en-US')
    p.set_default_timeout(45000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)[:100]))
    p.goto(url)
    expect(p.locator('#start')).to_be_enabled()
    def fits():
        clipped=p.evaluate("""()=>{
          const bad=[];
          if(document.documentElement.scrollWidth>innerWidth)bad.push('body');
          for(const el of document.querySelectorAll('button,.primary,#sound,.top,#lobby,#content,#modal,.price,.creator-links')){
            const rect=el.getBoundingClientRect();
            if(!el.getClientRects().length || rect.width===0 || el.closest('[hidden]'))continue;
            if(rect.left< -1||rect.right>innerWidth+1||el.scrollWidth>el.clientWidth+3)bad.push([el.id||el.className,Math.round(rect.left),Math.round(rect.right),el.scrollWidth-el.clientWidth])
          }
          return bad;
        }""")
        assert not clipped,(lang,mode,wall,clipped)
    for lang,width,height in [('en',320,650),('fa',390,844)]:
        if p.locator('html').get_attribute('lang')!=lang:p.click('#language')
        p.set_viewport_size({'width':width,'height':height})
        for mode in ['dark','light']:
            for wall in ['silk','fern','iris','amber']:
                p.click('#theme');p.click('#'+mode+'Mode');p.click('[data-wall='+wall+']')
                expect(p.locator('html')).to_have_attribute('data-scene',wall)
                fits()
                p.click('#close')
                p.locator('#join').hover()
                p.mouse.down()
                if mode=='light':assert p.locator('#join').evaluate("e=>getComputedStyle(e).color!=='rgb(255, 255, 255)'")
                p.mouse.up()
                p.click('#create')
                fits()
                p.click('#settings');fits();p.click('#filters');fits()
                if wall=='silk':p.screenshot(path=out/f'sound-{lang}-{mode}.png',animations='disabled')
                p.click('#closeSound')
                p.click('#pro')
                p.select_option('#planMonths','-1')
                fits()
                if wall=='fern':p.screenshot(path=out/f'offer-{lang}-{mode}.png',animations='disabled')
                p.click('#close')
                p.click('#author')
                expect(p.locator('.creator-links a')).to_have_count(5)
                fits()
                if wall=='iris':p.screenshot(path=out/f'about-{lang}-{mode}.png',animations='disabled')
                p.click('#close')
                print(lang,mode,wall,'passed',flush=True)
    p.set_viewport_size({'width':1366,'height':900})
    for mode in ('light','dark'):
        p.click('#theme')
        p.click('#'+mode+'Mode')
        p.click('[data-wall=silk]');p.click('#close')
        p.evaluate('scrollTo(0,0)')
        p.screenshot(path=out/f'home-{mode}.png')
    assert not errors,errors
    b.close()
