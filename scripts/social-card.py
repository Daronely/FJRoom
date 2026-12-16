"""Render the project's 1280 x 640 share card from the real lobby, fonts and artwork."""
import os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

url = os.environ.get('FJ_TEST_URL', 'http://127.0.0.1:3012/')
if urlsplit(url).hostname not in ('127.0.0.1', 'localhost'):
    raise ValueError('Use a local development site')
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(locale='en-US', reduced_motion='reduce',
                            viewport={'width': 1280, 'height': 640})
    page.goto(url)
    expect(page.locator('#start')).to_be_enabled()
    if page.locator('html').get_attribute('lang') != 'en':
        page.click('#language')
    page.click('#theme')
    page.click('#darkMode')
    page.click('#close')
    page.evaluate("""() => {
      document.body.insertAdjacentHTML('beforeend', `
        <article id="poster">
          <div><img width="68" height="68" src="assets/v9/voice93.svg"> FJRoom</div>
          <h2>One link.<br><span>One room.</span></h2>
          <p>Talk, draw, code and watch together.</p>
        </article>`)
    }""")
    page.add_style_tag(content="""
      body {overflow:hidden}
      body > :is(header, footer, aside), #lobby .console, #lobby .story > :not(.hero) {display:none!important}
      main, #home, #lobby, #lobby .story {display:contents!important}
      #home #lobby .hero {position:absolute;left:690px;top:159px;width:520px;
        height:322px;--pearl:246px;--wave:2.04;transform:scale(1.30)}
      #home #lobby .hero .orbit {border-width:1.35px}
      #poster {position:absolute;inset:0;display:flex;align-items:flex-start;
        justify-content:center;padding:0 0 0 88px;flex-direction:column;
        font:800 46px/1.1 Jakarta,sans-serif;letter-spacing:-.065em;color:#f8fcff}
      #poster div {display:flex;gap:15px;align-items:center}
      #poster h2 {font:800 107px/1.03 Jakarta,sans-serif;letter-spacing:-.075em;
        margin:48px 0 31px -5px}
      #poster h2 span {color:#a0fff1}
      #poster p {color:#ddeaff;font:500 30px/1.35 Jakarta,sans-serif;
        letter-spacing:-.03em;margin:0}
    """)
    page.evaluate('document.fonts.ready')
    page.screenshot(path='public/assets/v9/social-preview.jpg', type='jpeg', quality=95,
                    animations='disabled')
    browser.close()
