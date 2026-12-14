"""Four isolated Chromium guests with real WebRTC media and synthetic microphones."""
import os
import re
from pathlib import Path
from time import monotonic
from playwright.sync_api import sync_playwright, expect

url = os.environ.get("FJ_TEST_URL", "http://127.0.0.1:3012/")
out = os.environ.get("FJ_SHOTS")
errors=[]
expect.set_options(timeout=35000)

def check_mesh(pages):
    deadline=monotonic()+55
    while True:
        reports=[p.evaluate("""async () => {
            const peers=connections.filter(c=>c.connectionState!=='closed');
            return Promise.all(peers.map(async pc=>{
              const stats=Array.from((await pc.getStats()).values());
              const voices=stats.filter(x=>x.type==='inbound-rtp' && x.kind==='audio');
              return [pc.connectionState, voices.some(x=>x.packetsReceived>0 && x.totalAudioEnergy>0)];
            }));
        }""") for p in pages]
        if all(len(items)==len(pages)-1 and all(state=='connected' and energy for state,energy in items) for items in reports):
            print('Connected with nonzero incoming audio on',sum(map(len,reports)),'directions',flush=True)
            return
        if monotonic()>deadline:
            print(reports, errors)
            raise AssertionError("Incomplete mesh")
        pages[0].wait_for_timeout(450)

def capture(p,name):
    if out:
        p.wait_for_timeout(600)
        p.screenshot(path=str(Path(out)/(name+'.png')),full_page=True)

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM"),args=[
        "--use-fake-ui-for-media-stream","--allow-loopback-in-peer-connection",
        "--use-fake-device-for-media-stream","--autoplay-policy=no-user-gesture-required"])
    pages=[]
    for w,h in [(1366,880),(390,844),(320,700),(1050,850)]:
        p=browser.new_page(locale='fa-IR',viewport={'width':w,'height':h}, reduced_motion='reduce',permissions=['microphone'])
        p.set_default_timeout(60000)
        p.add_init_script("""{
            const Native = RTCPeerConnection;
            window.connections = [];
            window.RTCPeerConnection = class extends Native {
              constructor(opts) { super(opts); window.connections.push(this); }
            };
        }""")
        p.on("pageerror",lambda e:errors.append(e.name))
        pages.append(p)
    a,b,c,d=pages
    for p in pages: p.goto(url,wait_until='commit')
    for i,p in enumerate(pages):
        expect(p.locator('#start')).to_be_enabled()
        if not i:
            p.click('[data-count="4"]')
        else:
            p.click('#join')
            p.fill('#code',invite)
        p.fill('#name',['نسیم','آرش','لیلا','نیما'][i])
        p.click('#mic')
        p.click('#start')
        expect(p.locator('#room')).to_be_visible()
        expect(p.locator('#toggle')).to_have_attribute('aria-pressed','true')
        if not i:
            expect(p.locator('#manage svg')).to_be_visible()
            p.click('#invite')
            expect(p.locator('#content canvas')).to_be_visible()
            expect(p.locator('#content canvas')).to_have_attribute('width',re.compile('[0-9]+'))
            invite=p.locator('#inviteCode').inner_text().replace('-','')
            assert len(invite)==32
            p.click('#close')
        else: expect(p.locator('#manage')).to_be_hidden()
        if i==2:check_mesh(pages[:3])
    check_mesh(pages)
    for p in pages:
        expect(p.locator('.seat:not(.empty)')).to_have_count(4)
        assert p.evaluate('document.body.scrollWidth<=innerWidth')
        p.click('#chatToggle')
        expect(p.locator('#text')).to_be_enabled()
    for i,p in enumerate(pages):
        text=['سلام به همه!','سلام، صدای من خوبه؟','آره، عالیه','همه وصل شدیم'][i]
        p.fill('#text',text)
        p.press('#text','Enter')
        for guest in pages:expect(guest.locator('#messages')).to_contain_text(text)
    for p in (b,c):
        assert p.locator('.seats').bounding_box()['height'] < 165
    capture(a,'mesh')
    capture(b,'mesh-mobile')
    for p in pages:p.click('#chatClose')
    capture(a,'room-four')
    a.click('#manage')
    a.click('#lockRoom')
    expect(b.locator('#lockState')).to_be_visible()
    a.click('#manage')
    a.click('#lockRoom')
    expect(b.locator('#lockState')).to_be_hidden()
    a.click('#manage')
    a.click('#rotate')
    a.click('#confirmAction')
    expect(a.locator('#modal')).to_be_hidden()
    a.click('#invite')
    assert invite!=a.locator('#inviteCode').inner_text().replace('-','')
    a.click('#close')
    a.locator('.seat').filter(has_text='نیما').locator('.member-menu').click()
    a.locator('#volume').fill('40')
    a.click('#removeMember')
    a.click('#confirmAction')
    expect(d.locator('#lobby')).to_be_visible()
    check_mesh(pages[:3])
    print('Group chat, QR, lock, unlock, rotation and removal OK',flush=True)
    a.click('#hangup')
    a.click('#content .primary')
    for p in pages:expect(p.locator('#lobby')).to_be_visible()
    assert not errors,errors
    browser.close()
