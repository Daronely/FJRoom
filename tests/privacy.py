"""Local-only check of invitation handling, message recipients and exit cleanup."""
from playwright.sync_api import sync_playwright,expect
import re
url='http://127.0.0.1:3012/'
expect.set_options(timeout=32000)
with sync_playwright() as pw:
    br=pw.chromium.launch(args=['--allow-loopback-in-peer-connection'])
    a,b,c=[br.new_page(locale='en-US',reduced_motion='reduce') for n in range(3)]
    a.add_init_script("Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>{window.invited=s}}})")
    a.goto(url)
    expect(a.locator('#start')).to_be_enabled()
    a.fill('#name','Mina')
    a.click('[data-count="3"]')
    a.click('#start')
    a.click('#invite')
    a.click('#copyLink')
    link=a.evaluate('window.invited')
    assert re.fullmatch(re.escape(url)+r'#~[A-Za-z0-9_-]{22}',link)
    a.click('#close')
    for page,name in [(b,'Jon'),(c,'Ari')]:
        page.goto(link)
        expect(page.locator('#code')).to_have_value(link.split('#')[1])
        assert not '#' in page.url
        page.fill('#name',name);page.click('#start')
        expect(page.locator('#status.connected')).to_be_visible()
    for p in [a,b,c]:
        expect(p.locator('.seat:not(.empty)')).to_have_count(3)
        p.click('#chatToggle')
    a.locator('.seat').filter(has_text='Jon').locator('.member-menu').click()
    a.click('#direct');a.fill('#text','message to Jon');a.press('#text','Enter')
    expect(b.locator('#messages')).to_contain_text("message to Jon")
    a.click('.chat-context button')
    a.fill('#text','room wide');a.press('#text','Enter')
    expect(c.locator('#messages')).to_contain_text('room wide')
    expect(c.locator('#messages')).not_to_contain_text('message to Jon')
    a.click('#hangup');a.click('#content .primary')
    for p in (b,c):expect(p.locator('#lobby')).to_be_visible()
    a.wait_for_timeout(450)
    for p in (a,b,c):
        assert p.evaluate("""async()=>await new Promise(done=>{
        const req=indexedDB.open('fj-work',1);
        req.onsuccess=()=>{const count=req.result.transaction('sessions').objectStore('sessions').count();count.onsuccess=()=>done(count.result)}})""")==0
    print('Short invite round trip, fragment clearing, 3-person DM isolation and IndexedDB cleanup OK')
    br.close()
