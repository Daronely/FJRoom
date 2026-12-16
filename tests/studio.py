"""Two independent Chromium sessions. Share text and games in a private room."""
import os, re
from time import monotonic
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
url=os.environ.get('FJ_TEST_URL','http://127.0.0.1:3012/')
out=Path(os.environ['FJ_SHOTS'])
expect.set_options(timeout=30000)
with sync_playwright() as pw:
    browser=pw.chromium.launch(args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--allow-loopback-in-peer-connection','--autoplay-policy=no-user-gesture-required'])
    a=browser.new_page(locale='en-US',viewport={'width':1390,'height':840})
    b=browser.new_page(locale='fa-IR',is_mobile=True,has_touch=True,viewport={'width':375,'height':812})
    # Inspect the actual Web Audio output path, in addition to the toggle label.
    b.add_init_script("""{
      // The last gain now belongs to effects. Match the first negotiated audio
      // receiver so this test continues to measure the voice path.
      const connect=AudioNode.prototype.connect;
      window.RTCPeerConnection=class extends RTCPeerConnection {
        constructor(config){super(config); window.link=this}
      };
      AudioNode.prototype.connect=function(target,...rest){
        if (this instanceof MediaStreamAudioSourceNode && target instanceof GainNode &&
            this.mediaStream.getAudioTracks()[0]===window.link?.getReceivers().find(r=>r.track.kind==='audio')?.track)
          window.playbackLevel=target.gain;
        return connect.call(this,target,...rest);
      };
    }""")
    errors=[]
    for p in (a,b):
        p.on('pageerror',lambda e:errors.append(str(e)[:120]))
        p.set_default_timeout(50000)
        p.goto(url)
        expect(p.locator('#start')).to_be_enabled()
    if a.locator('html').get_attribute('lang')!='en': a.click('#language')
    a.fill('#name','Noor')
    a.click('#mic')
    a.click('#start')
    expect(a.locator('#room')).to_be_visible()
    expect(a.locator('#speaker')).to_be_hidden()
    a.click('#invite')
    invite=a.locator('#content code').inner_text().replace('-','')
    a.click('#close')
    a.click('#moreTools');a.click('#notes')
    expect(a.locator('#editor')).to_be_visible()
    a.fill('#editor','const room = "Studio";')
    b.click('#theme')
    b.click('#lightMode')
    b.click('[data-wall=fern]')
    b.click('#close')
    b.click('#join')
    b.fill('#code',invite)
    b.fill('#name','لیلا')
    b.click('#mic')
    b.click('#start')
    expect(b.locator('#status.connected')).to_be_visible()
    expect(b.locator('#speaker')).to_be_visible()
    # Poll the value directly. Page.wait_for_function may use eval between
    # animation frames, which the live site's content security policy disallows.
    def expect_gain(level):
        until=monotonic()+15
        while monotonic()<until:
            actual=b.evaluate("()=>window.playbackLevel?.value")
            if actual is not None and abs(actual-level)<.003:return
            b.wait_for_timeout(80)
        raise AssertionError(('Output gain',level,actual))
    b.click('#speaker')
    expect(b.locator('#speaker')).to_have_attribute('aria-pressed','false')
    expect_gain(.15)
    b.click('#speaker')
    expect_gain(1)
    print('Measured phone output gain at 15% and 100%')
    b.click('#moreTools');b.click('#notes')
    expect(b.locator('#editor')).to_have_value('const room = "Studio";')
    b.fill('#editor','const room = "Studio";\nconst users = ["Noor", "Leila"];')
    expect(a.locator('#editor')).to_have_value(b.input_value('#editor'))
    print('Late join and bidirectional shared text OK',flush=True)
    # Delay the outgoing edit on both sides until each editor has its own change.
    for p in (a,b):
        p.evaluate("""()=>{
            window.pendingUpdates=[];
            const native=RTCDataChannel.prototype.send;
            RTCDataChannel.prototype.send=function(v){
              if(typeof v==='string'&&v.includes('"kind":"doc"')) pendingUpdates.push(()=>native.call(this,v));
              else native.call(this,v);
            };
            window.releaseUpdates=()=>{RTCDataChannel.prototype.send=native;pendingUpdates.forEach(f=>f())};
        }""")
    for p,addition in [(a,'hello'),(b,'سلام')]:
        p.evaluate("""v=>{const a=document.getElementById('editor');a.value+='\\n// '+v;a.dispatchEvent(new Event('input'))}""",addition)
    for p in (a,b):p.evaluate('releaseUpdates()')
    for p in (a,b):
        for piece in ('hello','سلام'):expect(p.locator('#editor')).to_have_value(re.compile(piece))
    assert a.input_value('#editor')==b.input_value('#editor')
    print('Concurrent edits converged',flush=True)
    a.click('#newNote')
    a.fill('#filename','greeting.js')
    a.press('#filename','Enter')
    a.fill('#editor','// FJRoom\nconst names = ["Noor", "Leila"];\n\nfunction welcome(name) {\n  return "Hello, " + name;\n}\n\nnames.map(welcome);\n')
    b.locator('.tab').filter(has_text='greeting.js').click()
    expect(b.locator('#editor')).to_have_value(a.input_value('#editor'))
    shared_text=a.input_value('#editor')
    with b.expect_download() as item:b.click('#downloadNote')
    d=item.value
    assert d.suggested_filename=='greeting.js' and Path(d.path()).read_text()==a.input_value('#editor')
    # Running is an explicit local action. A peer receives only the source.
    a.fill('#filename','sum.py')
    a.press('#filename','Enter')
    program='def squares(n):\n    return [i ** 2 for i in range(1, n + 1)]\n\nprint(squares(5))\n'
    a.fill('#editor',program)
    expect(b.locator('#editor')).to_have_value(program)
    a.click('#runPython')
    expect(a.locator('#pyOutput')).to_have_text('[1, 4, 9, 16, 25]')
    expect(b.locator('.py-console')).to_be_hidden()
    b.press('#editor','Control+Enter')
    expect(b.locator('#pyOutput')).to_have_text('[1, 4, 9, 16, 25]')
    for p,name in [(a,'editor'),(b,'studio-phone')]:
        assert p.evaluate('document.body.scrollWidth<=innerWidth')
        p.screenshot(path=out/(name+'.png'),animations='disabled',full_page=True)
    a.click('#showInput')
    a.fill('#pyInput','سلام\n21')
    a.fill('#editor','print(input(), int(input()) * 2)')
    a.click('#runPython')
    expect(a.locator('#pyOutput')).to_have_text('سلام 42')
    expect(b.locator('#pyInput')).to_have_value('')
    shared_text=a.input_value('#editor')
    print("Local execution, private input, Persian output and explicit peer runs OK")
    a.click('#moreTools');a.click('#games');b.click('#moreTools');b.click('#games')
    for i,kind in enumerate(['dice','coin','dice','coin']):
        a.click('#game-'+kind)
        a.click('#roll')
        for p in (a,b):
            expect(p.locator('#roll')).to_be_enabled()
            expect(p.locator('.game-result')).to_contain_text('Noor')
            expect(p.locator('.past-results>div')).to_have_count(min(i,1))
        assert a.locator('.playground>div').get_attribute('style')==b.locator('.playground>div').get_attribute('style')
        a.screenshot(path=out/(kind+'.png'),animations='disabled')
    b.click('#roll')
    expect(a.locator('.game-result')).to_contain_text('لیلا')
    expect(a.locator('.past-results>div')).to_have_count(1)
    a.click('#moreTools');a.click('#notes')
    expect(a.locator('#editor')).to_have_value(shared_text)
    if url.startswith('http://127.0.0.1:'):
        bulk='یادداشت ' * 14500
        a.fill('#editor',bulk)
        b.click('#moreTools');b.click('#notes')
        b.wait_for_function('n=>editor.value.length===n',arg=len(bulk))
        assert b.input_value('#editor')==bulk
        print('Large multi-chunk Farsi note OK')
    a.click('#brand')
    expect(a.locator('#studio')).to_be_hidden()
    a.click('#backToCall')
    a.click('#hangup');a.click('#content .primary')
    expect(b.locator('#lobby')).to_be_visible()
    assert not errors,errors
    print('Tabs, file download, mobile levels, dice, coin, home and call cleanup OK')
    browser.close()
