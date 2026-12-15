"""Check the published install resources, the offline fallback and cache scope."""
from playwright.sync_api import sync_playwright,expect
import os
from urllib.parse import urljoin,urlsplit

url=os.getenv("FJ_TEST_URL","http://127.0.0.1:3012/")
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    context=browser.new_context(locale="en-US")
    page=context.new_page()
    page.set_default_timeout(35000)
    page.goto(url,wait_until='load')
    expect(page.locator('#start')).to_be_enabled()
    manifest=urljoin(url,page.locator("link[rel=manifest]").get_attribute("href"))
    data=page.evaluate('async u=>(await fetch(u)).json()',manifest)
    assert data['display']=='standalone'
    assert {i['sizes'] for i in data['icons']}=={'192x192','512x512'}
    for icon in data['icons']:
        signature=page.evaluate('''async u=>{
            const bytes=new Uint8Array(await (await fetch(u)).arrayBuffer())
            return Array.from(bytes.slice(0,4))
        }''',urljoin(url,icon['src']))
        assert signature==[137,80,78,71]
    assert page.evaluate("""async()=>!!await Promise.race([
       navigator.serviceWorker.ready, new Promise(done=>setTimeout(()=>done(false),18000))
    ])""")
    paths=page.evaluate("""async()=>{const files=[];for(const name of await caches.keys()){
        const cache=await caches.open(name);
        for(const key of await cache.keys()) files.push(new URL(key.url).pathname)
    }return files}""")
    assert paths==['/offline.html'],paths
    page.reload()
    assert page.evaluate('!!navigator.serviceWorker.controller')
    context.set_offline(True)
    page.reload()
    expect(page.locator('main')).to_contain_text('offline')
    context.set_offline(False)
    page.reload()
    expect(page.locator('#start')).to_be_enabled()
    result=page.goto(urljoin(url,'admin/'))
    expect(page.locator('#login')).to_be_visible()
    html=page.content()
    assert 'panel8.js' in html and 'v8</small>' in html
    if urlsplit(url).scheme=='https':
        assert 'no-store' in result.headers.get('cache-control','')
    print('Manifest, icon bytes, active service worker, isolated cache, offline recovery and admin v8 OK')
    browser.close()
