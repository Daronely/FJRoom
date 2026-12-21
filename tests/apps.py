"""Exercise the lobby with normal and app user agents, including recovery."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright,expect

url=os.getenv('FJ_TEST_URL','http://127.0.0.1:3012/')
out=Path(os.environ['FJ_SHOTS'])
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for name,width,version in [('Android',360,'1.0.1'), ('Android',360,'1.0.2'), ('Windows',1280,'1.1.1')]:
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
    # Legacy WebView2 without the version marker, and installed browser apps.
    for mode in ('webview','standalone','legacy'):
        ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Edg/141.0'
        page=browser.new_page(user_agent=ua+(' FJRoomDesktop/1.0' if mode=='legacy' else ''))
        if mode=='webview':
            page.add_init_script('window.chrome ??= {}; window.chrome.webview = {}')
        if mode=='standalone':
            page.add_init_script("""const real = window.matchMedia.bind(window);
            window.matchMedia=q=>q.startsWith('(display-mode: standalone)') ? real('all') : real(q)""")
        page.goto(url)
        expect(page.locator('#start')).to_be_enabled(timeout=30000)
        for selector in ('#desktopDownload','#androidDownload'):
            expect(page.locator(selector)).to_be_hidden()
        page.click('#language')
        expect(page.locator('#appDownloads')).to_be_hidden()
        page.close()
        print(mode,'no installer inside app',flush=True)
    for size,lang,platform in [(320,'en','Android'),(375,'fa','Android'),(1280,'fa','Android'),(375,'fa','Windows'),(1280,'en','Windows'),(390,'fa','iPhone')]:
        page=browser.new_page(locale=lang,viewport={'width':size,'height':780},user_agent=f'Mozilla/5.0 ({platform})')
        page.goto(url)
        expect(page.locator('#start')).to_be_enabled(timeout=30000)
        if platform=='iPhone':
            expect(page.locator('#appDownloads')).to_be_hidden()
            page.close()
            continue
        android=platform=='Android'
        button='#androidDownload' if android else '#desktopDownload'
        expect(page.locator('#desktopDownload' if android else '#androidDownload')).to_be_hidden()
        expect(page.locator(button)).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.click(button)
        expect(page.locator('.desktop-platform')).to_contain_text(platform)
        pairs=[('android-1.0.1','FJRoom-Android.apk'),('android-myket-1.0.2','FJRoom-Myket.apk')] if android else [('desktop-1.1.1','FJRoom-Setup-x64.exe'),('desktop-1.1.1','FJRoom-Portable-x64.zip')]
        for tag,name in pairs:
            base='assets/v9/'+tag+'-' if url.startswith('https://fj.jx3.ir/') else 'https://github.com/Daronely/FJRoom/releases/download/'+tag+'/'
            expect(page.locator(f'a[download="{name}"]')).to_have_attribute('href',base+name)
        assert page.locator('#content').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        page.screenshot(path=out/f'{platform}{size}.png')
        page.close()
        print(size,lang,platform,'links OK',flush=True)
    browser.close()
