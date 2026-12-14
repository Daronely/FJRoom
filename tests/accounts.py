"""Local-only verification flow with PHP mail redirected to a private capture directory."""
import os
import re
import secrets
from email import policy
from email.parser import BytesParser
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

url=os.environ.get('FJ_TEST_URL','http://127.0.0.1:3012/')
assert urlsplit(url).hostname in ('127.0.0.1','localhost')
mailbox=Path(os.environ['FJ_MAIL_DIR'])
out=os.getenv('FJ_SHOTS')
address='test-'+secrets.token_hex(6)+'@local.example'
def login(p):
    p.click('#account')
    p.fill('#email',address)
    existing=set(mailbox.glob('message.*'))
    p.click('.account-form button[type=submit]')
    expect(p.locator('#otp')).to_be_visible()
    items=set(mailbox.glob('message.*'))-existing
    mail=next(m for m in (BytesParser(policy=policy.default).parsebytes(f.read_bytes()) for f in items) if m['To']==address)
    code=re.search(r'\b[0-9]{6}\b',mail.get_content()).group()
    p.fill('#otp','000000')
    p.click('.account-form button[type=submit]')
    expect(p.locator('.feedback')).to_be_visible()
    p.fill('#otp',code)
    p.click('.account-form button[type=submit]')
    expect(p.locator('#personal')).not_to_have_attribute('hidden','')
    return code

with sync_playwright() as pw:
    browser=pw.chromium.launch()
    p=browser.new_page(locale='fa-IR',viewport={'width':1280,'height':850},reduced_motion='reduce')
    p.set_default_timeout(8000)
    errors=[]
    p.on("pageerror",lambda e:errors.append(e.name))
    p.goto(url)
    expect(p.locator('#start')).to_be_enabled()
    p.click('#language')
    code=login(p)
    expect(p.locator('#profileName')).to_be_visible()
    p.fill('#profileName','Nova')
    image=p.locator('.portrait-edit .portrait').screenshot()
    p.set_input_files('#photo',{'name':'portrait.png','mimeType':'image/png','buffer':image})
    expect(p.locator('.portrait-edit canvas')).to_be_visible()
    p.click('.account-form button[type=submit]')
    expect(p.locator('#name')).to_have_value('Nova')
    p.reload()
    expect(p.locator('#name')).to_have_value('Nova')
    expect(p.locator('#personal canvas')).to_be_visible()
    assert p.locator('html').get_attribute('lang')=='en'
    assert p.evaluate("""async code=>{
      // Check the consumed code without loading another copy of the UI modules.
      const {csrf}=await (await fetch('api.php',{cache:'no-store'})).json();
      const res=await fetch('api.php',{
        method:'POST',
        headers:{'Content-Type':'application/json','X-FJ-CSRF':csrf},
        body:JSON.stringify({action:'verify',code})
      });
      return !res.ok && (await res.json()).error==='otp';
    }""",code)
    p.click('#start')
    p.click('#hangup')
    p.click('#content .primary')
    expect(p.locator('#personal li')).to_have_count(1)
    expect(p.locator('#personal li')).to_contain_text('Nova')
    if out: p.screenshot(path=str(Path(out)/'profile.png'),full_page=True)
    p.set_viewport_size({'width':320,'height':640})
    p.click('#language')
    expect(p.locator('html')).to_have_attribute('lang','fa')
    expect(p.locator('#create')).to_have_text('اتاق جدید')
    assert p.evaluate('document.body.scrollWidth<=innerWidth')
    if out:p.screenshot(path=str(Path(out)/'profile-mobile.png'),full_page=True)
    p.click('#account')
    p.locator('#content .soft').filter(has_text='خروج').click()
    expect(p.locator('#personal')).to_be_hidden()
    p.reload()
    expect(p.locator('#start')).to_be_enabled()
    expect(p.locator('#personal')).to_be_hidden()
    q=browser.new_page(locale='fa-IR',viewport={'width':360,'height':740},reduced_motion='reduce')
    q.goto(url)
    expect(q.locator('#start')).to_be_enabled()
    login(q)
    expect(q.locator('#personal li')).to_have_count(1)
    q.click('#personal .minor')
    q.click('.account-form button[type=submit]')
    expect(q.locator('#personal li')).to_have_count(0)
    q.click('#account')
    q.click('.danger.minor')
    q.click('.account-form button[type=submit]')
    expect(q.locator('#personal')).to_be_hidden()
    assert not errors,errors
    browser.close()
    print('Local email, invalid and consumed codes, portrait, persistence, history, logout, second sign-in and deletion passed.')
