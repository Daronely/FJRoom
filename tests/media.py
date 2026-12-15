"""Locally generated video and silent WAV. Only synthetic media reaches the other test context."""
import time,io,subprocess,wave,os
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
url=os.getenv('FJ_TEST_URL','http://127.0.0.1:3012/')
out=Path(os.environ['FJ_SHOTS'])
movie=subprocess.check_output(['ffmpeg','-v','error','-f','lavfi','-i','testsrc2=size=240x128:rate=10','-t','28','-an','-c:v','libvpx','-threads','1','-b:v','100k','-f','webm','pipe:1'])
with sync_playwright() as pw:
    browser=pw.chromium.launch(args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--allow-loopback-in-peer-connection','--autoplay-policy=no-user-gesture-required'])
    a=browser.new_page(locale='en-US',viewport={'width':1440,'height':920})
    b=browser.new_page(locale='fa-IR',viewport={'width':375,'height':812},is_mobile=True,has_touch=True)
    errors=[]
    expect.set_options(timeout=21000)
    for page in [a,b]:
        page.set_default_timeout(25000)
        page.on('pageerror',lambda e:errors.append(str(e)[:160]))
        page.goto(url)
        expect(page.locator('#start')).to_be_enabled()
    a.fill('#name','Nora');a.click('#start');a.click('#invite')
    code=a.locator('#inviteCode').inner_text().replace('-','')
    a.click('#close')
    b.click('#join');b.fill('#code',code);b.fill('#name','امیر');b.click('#start')
    expect(b.locator('#status.connected')).to_be_visible()
    def tool(p,name):
        p.click('#moreTools');p.click('#'+name)
    for p in (a,b):tool(p,'watch')
    def media(p,buf):
        p.set_input_files('#filmFile',{'name':'sample.webm','mimeType':'video/webm','buffer':buf})
    def wait_video(p,condition):
        # Poll the element from Playwright. The site CSP excludes string evaluation.
        end=time.monotonic()+17
        while time.monotonic()<end:
            if p.locator('#film').evaluate(condition):return
            p.wait_for_timeout(150)
        raise AssertionError(condition)
    media(a,movie)
    b.click('#receiveFilm');b.click('#joinFilm')
    for p in (a,b):wait_video(p,'v=>v.videoWidth===240')
    a.locator('#film').evaluate('v=>v.play()')
    wait_video(b,'v=>v.currentTime>.4')
    a.locator('#film').evaluate('v=>v.pause()')
    wait_video(b,'v=>v.paused')
    a.locator('#film').evaluate('v=>v.currentTime=8')
    wait_video(b,'v=>Math.abs(v.currentTime-8)<0.7')
    print('WebRTC file consent, video decoding, host play, pause and seek OK')
    large=movie+bytes(6*1048576)
    media(a,large);expect(b.locator('#filmFile')).to_have_count(1)
    expect(b.locator('#receiveFilm')).to_have_count(0)
    media(b,large)
    wait_video(b,'v=>v.videoWidth===240')
    a.locator('#film').evaluate('v=>v.play()')
    wait_video(b,'v=>v.currentTime>.4')
    b.click('#followFilm')
    wait_video(b,'v=>v.paused')
    print('Over-limit video stays on device, local copy sync and opt out OK')
    for p in (a,b):tool(p,'effects')
    expect(b.locator('#fxMute')).to_have_attribute('aria-pressed','false')
    b.click('#fxMute')
    expect(b.locator('#fxMute')).to_have_attribute('aria-pressed','true')
    a.click('#fx-sparkle');b.wait_for_timeout(1000)
    expect(b.locator('#fxStatus')).not_to_contain_text('Nora')
    b.click('#fxMute');a.click('#fx-bell')
    expect(b.locator('#fxStatus')).to_contain_text('Nora')
    b.click('#fxMute')
    clip=io.BytesIO()
    with wave.open(clip,'wb') as w:
        w.setparams((1,2,8000,0,'NONE','NONE'));w.writeframes(bytes(16000))
    b.set_input_files('#fxFile',{'name':'chord.wav','mimeType':'audio/wav','buffer':clip.getvalue()})
    b.click('#playCustom')
    expect(a.locator('#fxStatus')).to_contain_text('Custom effect')
    expect(a.locator('.acceptFx')).to_have_count(0)
    a.screenshot(path=out/'soundboard.png',animations='disabled',full_page=True)
    a.click('#hangup');a.click('#content .primary')
    assert not errors,errors
    print('Listener mute, synth pads and live guest effect OK')
    browser.close()
