"""Disposable sign-in for local browser checks."""
import os, secrets, re
from email import policy
from email.parser import BytesParser
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import expect

url=os.getenv('FJ_TEST_URL','http://127.0.0.1:3012/')
assert urlsplit(url).hostname=='127.0.0.1'
mailbox=Path(os.environ['FJ_MAIL_DIR'])
expect.set_options(timeout=15000)
def register(p,name):
    address='lab-'+secrets.token_hex(6)+'@local.example'
    p.click('#account')
    p.fill('#email',address)
    existing=set(mailbox.glob('message.*'))
    p.click('.account-form button[type=submit]')
    expect(p.locator('#otp')).to_be_visible()
    mail=next(m for m in (BytesParser(policy=policy.default).parsebytes(f.read_bytes()) for f in set(mailbox.glob('message.*'))-existing) if m['To']==address)
    code=re.search(r'\b[0-9]{6}\b',mail.get_body(('plain',)).get_content()).group()
    p.fill('#otp',code)
    p.click('.account-form button[type=submit]')
    p.fill('#profileName',name)
    image=p.locator('.portrait-edit .portrait').screenshot()
    p.set_input_files('#photo',{'name':'portrait.png','mimeType':'image/png','buffer':image})
    expect(p.locator('.portrait-edit canvas')).to_be_visible()
    p.click('.account-form button[type=submit]')
    expect(p.locator('#name')).to_have_value(name)
    return address
