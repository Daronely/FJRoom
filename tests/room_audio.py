"""Measure sound at the Web Audio output of three independent room members."""
import io
import math
import os
import struct
import wave
from playwright.sync_api import sync_playwright, expect

url = os.getenv('FJ_TEST_URL', 'http://127.0.0.1:3012/')
# Tap each output in parallel. A muted player or a working UI alone cannot pass.
probe = """{
  window.meters = [];
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function(dest, ...rest) {
    if (dest === this.context.destination) {
      const meter = this.context.createAnalyser();
      meter.fftSize = 2048;
      meter.smoothingTimeConstant = 0;
      connect.call(this, meter);
      meters.push(meter);
    }
    return connect.call(this, dest, ...rest);
  };
  window.hears = hz => meters.some(m => {
    const bins = new Float32Array(m.frequencyBinCount);
    m.getFloatFrequencyData(bins);
    const bin = Math.round(hz * m.fftSize / m.context.sampleRate);
    return Math.max(...bins.slice(bin-1, bin+2)) > -45;
  });
}"""


def tone(hz, seconds):
    buf = io.BytesIO()
    with wave.open(buf, 'wb') as w:
        w.setparams((1, 2, 16000, 0, 'NONE', 'NONE'))
        cycle = b''.join(struct.pack('<h', int(16000 * math.sin(2 * math.pi * hz * i / 16000)))
                         for i in range(16000))
        w.writeframes(cycle * seconds)
    return {'name': f'tone-{hz}.wav', 'mimeType': 'audio/wav', 'buffer': buf.getvalue()}


def hear(p, hz, on=True):
    p.wait_for_function('([hz,on]) => hears(hz) === on', arg=[hz, on], timeout=9000)


def tool(p, name):
    p.click('#moreTools')
    p.click('#' + name)


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=['--allow-loopback-in-peer-connection'])
        errors = []
        expect.set_options(timeout=22000)

        def member(name, code=None, phone=False):
            p = browser.new_page(locale='fa-IR' if phone else 'en-US', reduced_motion='reduce',
                                 has_touch=phone, is_mobile=phone,
                                 viewport={'width': 375 if phone else 1320, 'height': 850})
            p.add_init_script(probe)
            p.on('pageerror', lambda e: errors.append(str(e)[:140]))
            p.goto(url)
            expect(p.locator('#start')).to_be_enabled()
            if code:
                p.click('#join')
                p.fill('#code', code)
            else:
                p.click('[data-count="3"]')
            p.fill('#name', name)
            p.click('#start')
            if code:
                expect(p.locator('#status.connected')).to_be_visible()
            return p

        host = member('Nora')
        host.click('#invite')
        code = host.inner_text('#inviteCode').replace('-', '')
        host.click('#close')
        first = member('Mina', code, True)
        tool(host, 'party')
        host.set_input_files('#songFile', tone(440, 140))
        host.click('#songPlay')
        hear(host, 440)
        hear(first, 440)
        late = member('Amir', code)
        hear(late, 440)
        print('Host, existing listener and late joiner hear music with microphones off')
        for p in (host, first, late):
            expect(p.locator('#toggle')).to_have_attribute('aria-pressed', 'false')
            expect(p.locator('#filesTool.unread')).to_have_count(0)
        first.click('#deaf')
        hear(first, 440, False)
        hear(late, 440)
        first.click('#deaf')
        hear(first, 440)
        tool(late, 'party')
        late.click('#songMute')
        hear(late, 440, False)
        hear(first, 440)
        late.click('#songMute')
        hear(late, 440)
        late.fill('#musicVolume', '35')
        late.fill('#musicVolume', '0')
        hear(late, 440, False)
        expect(late.locator('#songMute')).to_have_attribute('aria-pressed','true')
        late.click('#songMute')
        expect(late.locator('#musicVolume')).to_have_value('35')
        hear(late, 440)
        late.click('#songMute')
        late.fill('#musicVolume', '80')
        hear(late, 440)
        host.click('#songPlay')
        for p in (first, late):
            hear(p, 440, False)
        tool(first, 'effects')
        # Start both meters before pressing the pad. The last note lasts only 350 ms.
        for p in (host, late):
            p.evaluate('''() => {
                window.heardSparkle = false;
                const timer = setInterval(() => {
                    if (hears(1568)) {
                        window.heardSparkle = true;
                        clearInterval(timer);
                    }
                }, 10);
            }''')
        first.click('#fx-sparkle')
        for p in (host, late):
            p.wait_for_function('window.heardSparkle', timeout=9000)
        print('Room effects audible without opening the soundboard')
        tool(late, 'effects')
        late.click('#fxMute')
        host.click('#songPlay')
        hear(late, 440)
        first.set_input_files('#fxFile', tone(1300, 8))
        first.click('#playCustom')
        hear(host, 1300)
        hear(late, 440)
        assert not late.evaluate('hears(1300)')
        late.click('#fxMute')
        hear(late, 1300)
        hear(late, 440)
        late.fill('#fxVolume', '0')
        hear(late, 1300, False)
        hear(late, 440)
        hear(host, 1300, False)
        hear(first, 440)
        print('Music and custom guest clip use independent volume and mute controls')
        late.reload()
        expect(late.locator('#status.connected')).to_be_visible()
        if late.locator('#play').is_visible():
            late.click('#play')
        hear(late, 440)
        print('Reconnected listener receives the live song after reload')
        host.click('#hangup')
        host.click('#content .primary')
        assert not errors, errors
        browser.close()
