"""Test local defaults and simulated browser capabilities without opening any system device chooser."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from urllib.parse import urlsplit

url=os.environ.get('FJ_TEST_URL','http://127.0.0.1:3012/')
assert urlsplit(url).hostname=='127.0.0.1'
out=Path(os.environ['FJ_SHOTS'])
with sync_playwright() as pw:
    b=pw.chromium.launch()
    p=b.new_page(locale='de-DE',viewport={'width':390,'height':844},has_touch=True)
    errors=[]
    p.on('pageerror',lambda e:errors.append(e.name))
    p.goto(url)
    expect(p.locator('#start')).to_be_enabled()
    expect(p.locator('html')).to_have_attribute('lang','en')
    p.tap('#theme')
    p.tap('#lightMode')
    p.tap('[data-wall=fern]')
    expect(p.locator('html')).to_have_attribute('data-scene','fern')
    p.reload()
    expect(p.locator('html')).to_have_attribute('data-mode','light')
    expect(p.locator('html')).to_have_attribute('data-scene','fern')
    p.tap('#theme')
    photo=p.evaluate("""async()=>{
      const pic=document.createElement('canvas');
      pic.width=650;pic.height=600;
      const ctx=pic.getContext('2d');
      const colors=ctx.createLinearGradient(0,0,620,450);
      colors.addColorStop(0,'#f9baa3');colors.addColorStop(.4,'#af203a');colors.addColorStop(1,'#e19218');
      ctx.fillStyle=colors;ctx.fillRect(0,0,650,600);
      return Array.from(new Uint8Array(await (await new Promise(done=>pic.toBlob(done))).arrayBuffer()));
    }""")
    p.set_input_files('#wallFile',{'name':'sunset.png','mimeType':'image/png','buffer':bytes(photo)})
    expect(p.locator('#wallpaper')).to_be_visible()
    for mode in ['dark','light']:
        p.tap('#theme')
        p.tap('#'+mode+'Mode')
        p.keyboard.press('Escape')
        p.reload()
        expect(p.locator('#wallpaper')).to_be_visible()
        expect(p.locator('html')).to_have_attribute('data-mode',mode)
        assert p.evaluate("""()=>['#room','#lobby','#personal'].every(id=>{
           const color=getComputedStyle(document.querySelector(id)).backgroundColor;
           const [r,g,b,a]=color.match(/[.0-9]+/g).map(Number);
           return r===g && g===b && a>0 && a<.7;
        })""")
        p.screenshot(path=out/('custom-'+mode+'.png'),animations='disabled')
    p.tap('#theme')
    p.tap('[data-wall=silk]')
    p.keyboard.press('Escape')
    expect(p.locator('#wallpaper')).to_be_hidden()
    p.evaluate("""()=>{
        Object.defineProperty(navigator.mediaDevices,'enumerateDevices',{configurable:true,value:async()=>[
            {kind:'audiooutput',label:'Phone speaker',deviceId:'phone'},
            {kind:'audiooutput',label:'Disconnected',deviceId:'missing'}
        ]});
        HTMLMediaElement.prototype.setSinkId=async function(id){
          if(id==='missing')throw new Error('disconnected');
          window.outputSelected=id;
        };
    }""")
    p.fill('#name','Alex')
    p.tap('#start')
    p.tap('#speaker')
    p.get_by_role('button',name='Phone speaker').tap()
    expect(p.locator('#modal')).to_be_hidden()
    assert p.evaluate("window.outputSelected==='phone'")
    p.tap('#speaker')
    p.get_by_role('button',name='Disconnected').tap()
    expect(p.locator('#content [role=status]')).to_contain_text('unavailable')
    assert p.evaluate("window.outputSelected==='phone'")
    p.keyboard.press('Escape')
    p.evaluate('HTMLMediaElement.prototype.setSinkId=undefined')
    p.tap('#speaker')
    expect(p.locator('#content [role=status]')).to_contain_text('system controls')
    p.keyboard.press('Escape')
    p.tap('#hangup')
    p.click('#content .primary')
    expect(p.locator('#lobby')).to_be_visible()
    print('Default EN, touch themes, custom photo neutrality, speaker selection, rollback and fallback OK',flush=True)
    def region(route):
        if route.request.method!='GET': return route.continue_()
        response=route.fetch()
        route.fulfill(response=response,json={**response.json(),'persianRegion':True})
    p.route('**/api.php',region)
    p.reload()
    expect(p.locator('#start')).to_be_enabled()
    expect(p.locator('html')).to_have_attribute('lang','fa')
    p.tap('#language')
    p.reload()
    expect(p.locator('#start')).to_be_enabled()
    expect(p.locator('html')).to_have_attribute('lang','en')
    p.emulate_media(forced_colors='active',reduced_motion='reduce')
    assert p.locator('#lobby').evaluate("el=>getComputedStyle(el).backdropFilter==='none'")
    assert not errors,errors
    print('IP hint, manual override and forced-colors fallback OK')
    b.close()
