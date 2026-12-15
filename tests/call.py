"""Run against a disposable FJRoom instance with an unused test database."""
import os
from time import monotonic
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

url = os.environ.get("FJ_TEST_URL", "http://127.0.0.1:3012/")
out = os.environ.get("FJ_SHOTS")
errors = []

def capture(p, name):
    if out:
        p.wait_for_timeout(550)
        p.screenshot(path=str(Path(out) / (name + ".png")), full_page=True)

def new_window(browser, width=1280, height=820):
    ctx = browser.new_context(locale='fa-IR',viewport={"width":width, "height":height},
                              permissions=["microphone", "clipboard-write", "clipboard-read"])
    page = ctx.new_page()
    page.set_default_timeout(60000)
    page.on("pageerror", lambda e: errors.append(e.name))
    page.add_init_script("""{
      window.players = [];
      const NativeAudio=window.Audio;
      window.Audio=class extends NativeAudio {
        constructor(...args){ super(...args); window.players.push(this); }
      };
      const RTC = RTCPeerConnection;
      window.connections = [];
      window.RTCPeerConnection = class extends RTC {
        constructor(opts) { super(opts); window.connections.push(this); }
      };
      window.voicePlayer=()=>players.find(p=>p.srcObject?.getAudioTracks()[0]===
        connections.at(-1).getReceivers().find(r=>r.track.kind==='audio').track);
    }""")
    return page

def audio_stats(page):
    return page.evaluate("""async () => {
      const report = await connections.at(-1).getStats();
      for (const s of report.values()) if (s.type==='inbound-rtp' && s.kind==='audio') {
        return {packets:s.packetsReceived,energy:s.totalAudioEnergy};
      }
      return {packets:0,energy:0};
    }""")

def paused(a,b,packets):
    # A decoder can synthesize concealment samples after RTP stops. Check the
    # actual sender, packets received and playback mute independently.
    assert b.evaluate('connections.at(-1).getSenders()[0].track===null')
    assert audio_stats(a)['packets']==packets
    assert a.evaluate('voicePlayer().muted')

def live(page):
    try:
        expect(page.locator("#room")).to_be_visible(timeout=30000)
        expect(page.locator("#status.connected")).to_be_visible(timeout=40000)
        expect(page.locator("#text")).to_be_enabled(timeout=10000)
    except Exception:
        print("Visible state", page.locator("#status").inner_text(),page.locator("#error").text_content(),errors)
        print(page.evaluate("connections.map(c=>[c.signalingState,c.connectionState,c.iceConnectionState])"))
        raise

expect.set_options(timeout=15000)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM"),
       args=["--use-fake-ui-for-media-stream","--allow-loopback-in-peer-connection","--use-fake-device-for-media-stream","--autoplay-policy=no-user-gesture-required"])
    a = new_window(browser)
    b = new_window(browser,390,844)
    a.goto(url)
    expect(a.locator("#start")).to_be_enabled()
    capture(a,"lobby")
    a.click("#settings")
    expect(a.locator("#device")).to_be_visible()
    a.click("#closeSound")
    a.fill("#name","نسیم")
    a.click("#mic")
    a.click("#protect")
    a.fill("#password","testing-room-only")
    a.click("#start")
    expect(a.locator("#room")).to_be_visible()
    a.click("#invite")
    invite = a.locator("#content code").inner_text().replace("-","")
    a.click("#close")
    b.goto(url+"#"+invite)
    expect(b.locator("#code")).to_have_value(invite)
    assert "#" not in b.url
    b.fill("#name","آرش")
    b.click("#mic")
    b.click("#start")
    expect(b.locator("#error")).to_be_visible()
    expect(b.locator("#secretField")).to_be_visible()
    b.fill("#password","testing-room-only")
    b.click("#start")
    expect(b.locator("#room")).to_be_visible()
    live(a)
    live(b)
    print("Data channels open", flush=True)
    a.wait_for_timeout(2500)
    for p in (a,b):
        stats=audio_stats(p)
        print("Incoming audio",stats,flush=True)
        assert stats["packets"]>0 and stats["energy"]>0
        assert p.evaluate("document.body.scrollWidth<=innerWidth")
    capture(a,"room")
    a.click("#chatToggle")
    b.click("#chatToggle")
    message = "سلام! <em>پیام</em>"
    a.fill("#text",message)
    a.press("#text","Enter")
    expect(b.locator("#messages")).to_contain_text(message)
    expect(b.locator("#messages em")).to_have_count(0)
    b.fill("#text","صدات رو دارم")
    b.press("#text","Enter")
    expect(a.locator("#messages")).to_contain_text("صدات رو دارم")
    capture(b,"mobile-chat")
    b.click("#toggle")
    expect(b.locator("#toggle")).to_have_attribute("aria-pressed","false")
    b.wait_for_timeout(550)
    packets=audio_stats(a)["packets"]
    a.wait_for_timeout(900)
    paused(a,b,packets)
    b.click("#toggle")
    expect(b.locator("#toggle")).to_have_attribute("aria-pressed","true")
    b.click("#deaf")
    expect(b.locator("#toggle")).to_have_attribute("aria-pressed","false")
    b.click("#deaf")
    expect(b.locator("#toggle")).to_have_attribute("aria-pressed","true")
    print("Chat and audio controls OK",flush=True)
    b.click('#settings')
    initial=b.input_value('#gain')
    b.fill('#gain','0')
    a.wait_for_timeout(750)
    packets=audio_stats(a)['packets']
    a.wait_for_timeout(900)
    paused(a,b,packets)
    before=audio_stats(a)['energy']
    b.click('#closeSound')
    deadline=monotonic()+6
    while monotonic()<deadline and audio_stats(a)['energy']-before<.01:
        a.wait_for_timeout(100)
    assert audio_stats(a)['energy']-before>.01
    b.click('#settings')
    expect(b.locator('#gain')).to_have_value(initial)
    b.click('#testMic')
    expect(b.locator('#sound')).to_have_attribute('data-processor','browser')
    expect(b.locator('#toggle')).to_have_attribute('aria-pressed','false')
    a.wait_for_timeout(600)
    before=audio_stats(a)['energy']
    packets=audio_stats(a)['packets']
    a.wait_for_timeout(1400)
    paused(a,b,packets)
    b.click('#testMic')
    expect(b.locator('#sound')).to_have_attribute('data-playing','true')
    a.wait_for_timeout(500)
    paused(a,b,packets)
    expect(b.locator('#toggle')).to_have_attribute('aria-pressed','true')
    deadline=monotonic()+6
    while monotonic()<deadline and audio_stats(a)['energy']-before<.01:
        a.wait_for_timeout(100)
    assert audio_stats(a)['energy']-before>.01
    assert a.evaluate('!voicePlayer().muted')
    print('Live gain, revert, private recording and replay, restored remote audio OK',flush=True)
    b.click('#closeSound')
    b.click('#brand')
    expect(b.locator('#backToCall')).to_be_visible()
    before=audio_stats(a)['energy']
    a.wait_for_timeout(900)
    assert audio_stats(a)['energy']-before>.01
    b.click('#backToCall')
    live(b)
    b.click('#settings')
    b.click('#ptt')
    b.click('#saveSound')
    expect(b.locator('#talk')).to_be_visible()
    expect(b.locator('#toggle')).to_have_attribute('aria-pressed','false')
    b.locator('#text').focus()
    b.keyboard.down('v')
    expect(b.locator('#toggle')).to_have_attribute('aria-pressed','false')
    b.keyboard.up('v')
    b.click('#chatClose')
    b.wait_for_timeout(700)
    packets=audio_stats(a)['packets']
    before=audio_stats(a)['energy']
    a.wait_for_timeout(900)
    paused(a,b,packets)
    b.keyboard.down('v')
    expect(b.locator('#toggle')).to_have_attribute('aria-pressed','true')
    deadline=monotonic()+6
    while monotonic()<deadline and audio_stats(a)['energy']-before<.01:
        a.wait_for_timeout(100)
    assert audio_stats(a)['energy']-before>.01
    b.keyboard.up('v')
    expect(b.locator('#toggle')).to_have_attribute('aria-pressed','false')
    b.wait_for_timeout(650)
    packets=audio_stats(a)['packets']
    before=audio_stats(a)['energy']
    a.wait_for_timeout(900)
    paused(a,b,packets)
    print("Remote energy confirmed hold, release and the typing guard",flush=True)
    b.reload()
    live(b)
    expect(b.locator("#messages")).to_contain_text(message)
    deadline = monotonic() + 10
    while monotonic() < deadline:
        stats = audio_stats(b)
        if stats["packets"] > 0 and stats["energy"] > 0:
            break
        b.wait_for_timeout(150)
    assert stats["packets"] > 0 and stats["energy"] > 0
    print("Audio after guest reload", stats, flush=True)
    print("Reconnect OK",flush=True)
    a.click("#hangup")
    a.click("#content button.primary")
    expect(a.locator("#lobby")).to_be_visible()
    expect(b.locator("#lobby")).to_be_visible(timeout=20000)
    print("Owner closure OK",errors,flush=True)
    assert not errors
    browser.close()
