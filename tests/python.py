"""Browser-only Python runner tests. Use anonymous private rooms and synthetic source."""
from playwright.sync_api import sync_playwright,expect
import os
from pathlib import Path
url=os.environ.get('FJ_TEST_URL','http://127.0.0.1:3012/')
out=Path(os.environ['FJ_SHOTS'])
with sync_playwright() as pw:
    b=pw.chromium.launch()
    p=b.new_page(viewport={'width':320,'height':655},locale='en-US',is_mobile=True,has_touch=True,reduced_motion='reduce')
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)[:90]))
    p.goto(url)
    expect.set_options(timeout=30000)
    expect(p.locator('#start')).to_be_enabled()
    if p.locator('html').get_attribute('lang')!='en':p.click('#language')
    p.fill('#name','Rana')
    p.click('#start')
    p.click('#moreTools');p.click('#notes')
    expect(p.locator('#filename')).to_have_value('main.py')
    def run(code,expected):
        p.fill('#editor',code)
        p.click('#runPython')
        expect(p.locator('#pyOutput')).to_contain_text(expected)
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    run('import math\nprint(math.sqrt(64))','8.0')
    run('print(input())','EOFError')
    p.click('#showInput')
    p.fill('#pyInput','آزمایش\n48')
    run('print(input(),int(input())+1)','آزمایش 49')
    p.screenshot(path=out/'runner-small.png',full_page=True)
    run('print(1/0)','ZeroDivisionError')
    run('print(','SyntaxError')
    run('print("x"*50000)','Output truncated')
    # No live service receives an expensive test. The browser owns the worker.
    if url.startswith('http://127.0.0.1:'):
        p.fill('#editor','while True: pass')
        p.click('#runPython')
        expect(p.locator('.py-title span')).to_have_text('Running')
        p.click('#runPython')
        expect(p.locator('#pyOutput')).to_contain_text('Execution stopped')
        run('while True: pass','Stopped after 5 seconds')
    run('print(3*7)','21')
    p.click('#closeStudio')
    p.click('#hangup')
    p.click('#content .primary')
    expect(p.locator('#lobby')).to_be_visible()
    assert not errors,errors
    print('Python, input, errors, output bounds, recovery and small display passed')
    b.close()
