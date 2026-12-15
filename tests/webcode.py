"""A fresh private room exercises extension detection, downloads and preview isolation."""
import os,zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
url=os.getenv("FJ_TEST_URL","http://127.0.0.1:3012/")
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    p=browser.new_page(locale='en-US',viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)[:150]))
    p.on('console',lambda m: print(m.type,m.text[:185]) if m.type in ['error','warning'] else None)
    expect.set_options(timeout=30000)
    p.goto(url)
    expect(p.locator('#start')).to_be_enabled()
    if p.locator('html').get_attribute('lang')!='en':p.click('#language')
    p.fill('#name','Eli')
    p.click('#start')
    p.click('#moreTools');p.click('#notes')
    p.click('#newNote')
    def file(name,src):
        p.fill('#filename',name)
        p.press('#filename','Enter')
        p.fill('#editor',src)
    def open_link(title):
        expect(p.locator('#previewLink')).to_be_visible()
        with p.expect_popup() as popup:p.click('#previewLink')
        view=popup.value
        expect(view.frame_locator('iframe').locator('h1')).to_have_text(title)
        assert view.frame_locator('iframe').locator('script,meta[http-equiv="refresh"],a[href]').count()==0
        view.close()
    file('test.html','<h1>سلام</h1><a href="/">link</a><script>document.body.innerText="error"</script>')
    expect(p.locator('#runPython')).to_have_text('Create link')
    p.click('#runPython');open_link('سلام')
    expect(p.locator('#copyPreview')).to_be_visible()
    p.fill('#editor','<h1>new</h1>')
    expect(p.locator('#previewLink')).to_be_hidden()
    expect(p.locator('#copyPreview')).to_be_hidden()
    print('Sandboxed HTML preview and stale link removal OK')
    file('app.PHP','<?php echo "<h1>".(6*7)."</h1>"; ?>')
    expect(p.locator('#runPython')).to_have_text('Run PHP')
    p.click('#runPython')
    expect(p.locator('#pyOutput')).to_contain_text('<h1>42</h1>',timeout=65000)
    open_link('42')
    print('Browser PHP preview OK')
    file('hello.php','<h1><?= "سلام"; ?></h1>')
    p.click('#runPython')
    expect(p.locator('#pyOutput')).to_contain_text('<h1>سلام</h1>')
    file('notes.txt','Sample notes')
    expect(p.locator('#runPython')).to_be_hidden()
    file('run.py','print(17+4)')
    p.click('#runPython')
    expect(p.locator('#pyOutput')).to_contain_text('21')
    with p.expect_download() as d:p.click('#downloadZip')
    with zipfile.ZipFile(d.value.path()) as z:
        assert sorted(z.namelist())==['main.py','run.py']
        assert z.read('run.py')==b'print(17+4)'
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    p.wait_for_timeout(400);p.reload()
    p.click('#moreTools');p.click('#notes')
    expect(p.locator('.note-tabs')).to_contain_text('run.py')
    p.click('#hangup');p.click('#content .primary')
    expect(p.locator('#lobby')).to_be_visible()
    assert not errors,errors
    print('Live renames, ZIP, Python and single-member reload OK')
    browser.close()
