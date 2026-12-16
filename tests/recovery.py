"""Local loopback only. Close a real RTC chat channel and check the fresh connection."""
import os
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

url = os.environ.get('FJ_TEST_URL','http://127.0.0.1:3012/')
assert urlsplit(url).hostname == '127.0.0.1'
with sync_playwright() as pw:
    browser = pw.chromium.launch(args=['--allow-loopback-in-peer-connection'])
    host, guest = [browser.new_page(locale='en-US', reduced_motion='reduce') for _ in range(2)]
    expect.set_options(timeout=30000)
    host.add_init_script("""{
      const make = RTCPeerConnection.prototype.createDataChannel;
      window.chats = [];
      RTCPeerConnection.prototype.createDataChannel = function(...args) {
        const c = make.apply(this, args);
        if (c.label === 'chat') window.chats.push(c);
        return c;
      };
    }""")
    for i,p in enumerate([host,guest]):
        p.goto(url)
        expect(p.locator('#start')).to_be_enabled()
        if i:
            p.click('#join')
            p.fill('#code',code)
        p.fill('#name',['Armin','Nika'][i])
        p.click('#start')
        if not i:
            p.click('#invite')
            code=host.inner_text('#inviteCode').replace('-','')
            p.click('#close')
    for p in [host,guest]:
        expect(p.locator('#status.connected')).to_be_visible()
    host.evaluate('chats[0].close()')
    host.wait_for_function("chats.length>1 && chats.at(-1).readyState==='open'", timeout=42000)
    for p in [host,guest]:
        expect(p.locator('#status.connected')).to_be_visible()
        p.click('#chatToggle')
    guest.fill('#text','connection restored')
    guest.press('#text','Enter')
    expect(host.locator('#messages')).to_contain_text('connection restored')
    host.click('#chatClose')
    host.click('#hangup')
    host.click('#content .primary')
    expect(guest.locator('#lobby')).to_be_visible()
    print('New data channel and delivered chat after interruption, without a reload')
    browser.close()
