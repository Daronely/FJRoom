"""Real private two-browser RTC session. The SpeechRecognition adapter is a controlled stub."""
import json,zipfile,os
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
url=os.getenv('FJ_TEST_URL','http://127.0.0.1:3012/')
out=Path(os.environ['FJ_SHOTS'])
with sync_playwright() as pw:
    browser=pw.chromium.launch(args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--allow-loopback-in-peer-connection'])
    a=browser.new_page(locale='en-US',viewport={'width':1440,'height':922})
    b=browser.new_page(locale='fa-IR',viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    b.add_init_script('window.SpeechRecognition = window.webkitSpeechRecognition = undefined')
    a.add_init_script("""window.SpeechRecognition=class{
     get processLocally(){return this.local}set processLocally(v){this.local=v}
     static available(){return Promise.resolve('available')}
     start(){if(!this.local)throw Error();window.started=this}
     abort(){window.started=null}
     speak(text){const r=[{transcript:text}];r.isFinal=true;this.onresult({results:[r],resultIndex:0})}
    }""")
    errors=[]
    expect.set_options(timeout=26000)
    for page,lang in [(a,'en'),(b,'fa')]:
        page.set_default_timeout(25000)
        page.on('pageerror',lambda e:errors.append(str(e)[:160]))
        page.goto(url)
        expect(page.locator('#start')).to_be_enabled()
        if page.locator('html').get_attribute('lang')!=lang:page.click('#language')
    a.click('#template');a.click('#preset-pair')
    expect(a.locator('#roomOptions')).to_contain_text('Pair programming')
    a.fill('#name','Noor');a.click('#start');a.click('#invite')
    code=a.locator('#inviteCode').inner_text().replace('-','')
    a.click('#close')
    b.click('#theme');b.click('#lightMode');b.click('[data-wall=fern]');b.click('#close')
    b.click('#join');b.fill('#code',code);b.fill('#name','لیلا');b.click('#start')
    expect(b.locator('#status.connected')).to_be_visible()
    def tool(p,name):
        p.click('#moreTools');p.click('#'+name)
    def shot(p,name):
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"),p.viewport_size
        p.screenshot(path=out/(name+'.png'),animations='disabled',full_page=True)
    a.click('#react');a.click('#hand')
    expect(b.locator('.hand-up')).to_be_visible()
    b.click('#react');b.locator('.room-reactions button').nth(1).click()
    expect(a.locator('.burst')).to_have_text('👏')
    a.click('#moreTools');shot(a,'toolbox');a.click('#journal')
    tool(b,'journal')
    sample='## Shared ideas\n\n- [ ] Prototype\n- [ ] Sketch\n\n$E=mc^2$\n\n<script>alert(1)</script>'
    a.fill('#journalText',sample)
    expect(b.locator('#journalText')).to_have_value(sample)
    b.click('#notePreview')
    expect(b.locator('#journalPage math')).to_have_count(1)
    assert b.locator('#journalPage script').count()==0
    b.locator('#journalPage input').first.click()
    expect(a.locator('#journalText')).to_have_value(sample.replace('[ ]','[x]',1))
    b.click('#notePreview');b.press('#journalText','Control+End');b.keyboard.insert_text('\n\nزمان جلسه')
    expect(a.locator('#journalText')).to_have_value(sample.replace('[ ]','[x]',1)+'\n\nزمان جلسه')
    a.fill('#journalText','## Design review\n\n- [x] Sketch the layout\n- [ ] Review the prototype\n- [ ] Test the mobile view\n\n### Motion\n\nEase out with $1-(1-t)^3$\n\nزمان جلسه')
    a.click('#notePreview');shot(a,'journal');shot(b,'phone-note')
    print('Templates, reactions, hand, bilingual shared checklist, math, plain HTML OK')
    for p in (a,b):tool(p,'captions')
    a.click('#toggle')
    expect(a.locator('#toggle')).to_have_attribute('aria-pressed','true')
    b.fill('#captionText','سلام به همه')
    b.click('#sendCaption')
    expect(a.locator('#captionsFeed')).to_contain_text('سلام به همه')
    expect(b.locator('#startCaptions')).to_have_count(0)
    a.check('#caption-share');a.click('#startCaptions')
    a.evaluate("window.started.speak('testing captions')")
    expect(b.locator('#captionsFeed')).to_contain_text('testing captions')
    a.click('#toggle')
    assert a.evaluate('!window.started')
    print('Caption local-only adapter, sharing, abort on mute OK')
    tool(a,'focus')
    a.click('#beginFocus')
    a.locator('.tool-body button').filter(has_text='focusing').first.click()
    expect(a.locator('#weekTotal')).not_to_have_text('00:00:00')
    print('Study timer OK')
    for p in (a,b):tool(p,'poll')
    a.fill('#ask','Ship?');a.fill('#choice0','Yes');a.fill('#choice1','No');a.click('#startPoll')
    b.locator('.vote').first.click()
    expect(a.locator('.vote').first).to_contain_text('Yes · 1')
    tool(a,'board')
    a.click('#draw-box')
    rect=a.locator('#paper').bounding_box()
    a.mouse.move(rect['x']+30,rect['y']+30);a.mouse.down()
    a.mouse.move(rect['x']+140,rect['y']+95,steps=6);a.mouse.up()
    tool(a,'notes')
    a.fill('#editor','print(42)')
    a.click('#codeHistory');a.click('#saveRev');a.click('#close')
    a.fill('#editor','print(99)')
    a.click('#codeHistory')
    expect(a.locator('.diff .removed')).to_contain_text('print(42)')
    expect(a.locator('.diff .added')).to_contain_text('print(99)')
    a.click('#restoreRev')
    expect(a.locator('#editor')).to_have_value('print(42)')
    print('Save, compare and restore code OK')
    a.click('#chatToggle')
    a.fill('#text','Hello');a.press('#text','Enter')
    b.click('#chatToggle');expect(b.locator('#messages')).to_contain_text('Hello')
    a.click('#hangup')
    def verify(p,sel):
        with p.expect_download() as d:p.click(sel)
        with zipfile.ZipFile(d.value.path()) as z:
            assert z.read('code/main.py')==b'print(42)'
            assert z.read('board.png').startswith(b'\x89PNG')
            assert 'زمان جلسه' in z.read('notes.md').decode()
            assert json.loads(z.read('polls.json'))[0]['answers'][0]['count']==1
            assert json.loads(z.read('messages.json'))[-1]['body']=='Hello'
            assert code not in z.read('messages.txt').decode()
    verify(a,'#sessionExport')
    a.click('#content .primary')
    expect(b.locator('#lastSession')).to_be_visible()
    verify(b,'#lastSession button:first-child')
    b.click('#lastSession button:nth-child(2)')
    expect(b.locator('#lastSession')).to_have_count(0)
    assert not errors,errors
    print('Both ZIP exports after polls, chat, code and unmounted board OK')
    browser.close()
