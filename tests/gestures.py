"""Drag and keyboard alternatives, custom backdrop persistence and reset."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
url=os.environ.get('FJ_TEST_URL','http://127.0.0.1:3012/')
expect.set_options(timeout=25000)
with sync_playwright() as pw:
    b=pw.chromium.launch()
    p=b.new_page(locale='fa-IR',viewport={'width':390,'height':844})
    p.set_default_timeout(40000)
    errors=[]
    p.on('pageerror',lambda err:errors.append(err.name))
    p.goto(url)
    expect(p.locator('#start')).to_be_enabled()
    def swipe(start,end):
        p.locator(start).hover()
        r=p.locator(end).bounding_box()
        p.mouse.down()
        p.mouse.move(r['x']+r['width']/2,r['y']+r['height']/2,steps=9)
        p.mouse.up()
    swipe('#create','#join')
    expect(p.locator('#code')).to_be_visible()
    p.locator('#create').press('Enter')
    expect(p.locator('#code')).to_be_hidden()
    swipe('[data-count="2"]','[data-count="4"]')
    expect(p.locator('[data-count="4"]')).to_have_attribute('aria-pressed','true')
    p.click('#language')
    swipe('#create','#join')
    expect(p.locator('#code')).to_be_visible()
    p.click('#create')
    p.click('#settings')
    swipe('#sound .segments button:first-child','#filters')
    expect(p.locator('#noise')).to_be_visible()
    p.click('#closeSound')
    p.click('#theme')
    p.set_input_files('#wallFile','public/assets/tide.webp')
    expect(p.locator('#wallpaper')).to_be_visible()
    p.reload()
    expect(p.locator('#wallpaper')).to_be_visible()
    p.click('#theme')
    p.click('#content button:has-text("Remove image")')
    expect(p.locator('#wallpaper')).to_be_hidden()
    assert p.locator('footer a').get_attribute('href')=='https://github.com/Daronely'
    assert not errors,errors
    print('FA + EN drags, keyboard, settings, background persistence/reset and footer OK')
    b.close()
