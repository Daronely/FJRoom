"""Exercise narrow screens, reduced motion and listener fallback."""
from playwright.sync_api import sync_playwright, expect
import os

url = os.environ.get('FJ_TEST_URL', 'http://127.0.0.1:3012/')
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
    page = browser.new_page(locale='fa-IR',reduced_motion='reduce')
    page.add_init_script("""navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException('Permission denied', 'NotAllowedError');
    };""")
    page.goto(url)
    expect(page.locator('#start')).to_be_enabled()
    for width, height in [(320,670),(390,844),(768,1024),(1280,720),(1440,900)]:
        page.set_viewport_size(dict(width=width,height=height))
        for selector in ['#join','#create','#settings','#closeSound','#help','#close']:
            page.click(selector)
            assert page.evaluate("document.body.scrollWidth<=innerWidth")
        assert page.eval_on_selector('.ball','b=>getComputedStyle(b).animationName')=='none'
    page.click('#protect')
    page.fill('#password','room-check')
    page.click('#reveal')
    page.click('#join')
    assert page.input_value('#password')==''
    assert page.get_attribute('#password','type')=='password'
    page.click('#create')
    page.fill('#name','...')
    page.click('#start')
    expect(page.locator('#error')).to_be_visible()
    page.click('#dice')
    assert page.input_value('#name')
    page.click('#mic')
    page.click('#start')
    expect(page.locator('#room')).to_be_visible()
    expect(page.locator('#toast')).to_contain_text('مجوز')
    expect(page.locator('#toggle')).to_have_attribute('aria-pressed','false')
    page.context.set_offline(True)
    expect(page.locator('#health')).to_have_text('ارتباط با سرور قطع شد')
    page.context.set_offline(False)
    expect(page.locator('#health')).to_have_text('سرور متصل است',timeout=10000)
    page.click('#hangup')
    page.click('#content .primary')
    print('Widths, reduced motion, settings, help, random names and denied mic OK')
    browser.close()
