"""Exercise the lobby with normal and app user agents, including recovery."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright,expect

url=os.getenv('FJ_TEST_URL','http://127.0.0.1:3012/')
out=Path(os.environ['FJ_SHOTS'])
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for name,width,version in [('Android',360,'1.0.1'), ('Windows',1280,'1.1.1')]:
        for lang in ('fa','en'):
            ctx=browser.new_context(locale=lang,viewport={'width':width,'height':740},
                user_agent='Mozilla/5.0 FJRoom'+name+'/'+version)
            page=ctx.new_page()
            errors=[]
            page.on('pageerror',lambda e:errors.append(e.name))
            ctx.route('**/api.php',lambda route:route.abort())
            page.goto(url)
            expect(page.locator('#retryApp')).to_be_visible()
            expect(page.locator('#desktopDownload')).to_be_hidden()
            expect(page.locator('#androidDownload')).to_be_hidden()
            page.screenshot(path=out/(name+'-'+lang+'-retry.png'))
            ctx.unroute('**/api.php')
            page.click('#retryApp')
            expect(page.locator('#appState')).to_be_hidden(timeout=30000)
            expect(page.locator('#start')).to_be_enabled()
            ctx.set_offline(True)
            expect(page.locator('#appState')).to_be_visible()
            ctx.set_offline(False)
            expect(page.locator('#appState')).to_be_hidden(timeout=30000)
            assert not errors,errors
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
            print(name,lang,'offline, retry, recovery and app footer passed')
            ctx.close()
    for size,lang in [(320,'en'),(375,'fa'),(768,'en'),(1280,'fa')]:
        page=browser.new_page(locale=lang,viewport={'width':size,'height':780})
        page.goto(url)
        expect(page.locator('#start')).to_be_enabled(timeout=30000)
        expect(page.locator('#desktopDownload')).to_be_visible()
        expect(page.locator('#androidDownload')).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.screenshot(path=out/f'buttons{size}.png',full_page=True)
        page.click('#androidDownload')
        expect(page.locator('.desktop-platform')).to_contain_text('Android')
        link=page.locator('a[download="FJRoom-Android.apk"]')
        base='assets/v9/android-1.0.1-' if url.startswith('https://fj.jx3.ir/') else 'https://github.com/Daronely/FJRoom/releases/download/android-1.0.1/'
        expect(link).to_have_attribute('href',base+'FJRoom-Android.apk')
        assert page.locator('#content').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        page.screenshot(path=out/f'apk{size}.png')
        page.close()
        print(size,lang,'Android links OK')
    browser.close()
