"""Compact lobby, circular reactions and soundboard geometry."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
url=os.getenv('FJ_TEST_URL','http://127.0.0.1:3012/')
out=Path(os.environ['FJ_SHOTS'])
with sync_playwright() as pw:
 b=pw.chromium.launch()
 p=b.new_page(locale='en-US',reduced_motion='reduce')
 p.goto(url)
 expect(p.locator('#start')).to_be_enabled(timeout=30000)
 sizes=[(320,640,'en'),(375,812,'fa'),(1280,780,'en'),(1366,768,'fa'),(990,650,'en')]
 def setup(w,h,l):
  p.set_viewport_size(dict(width=w,height=h))
  if p.locator('html').get_attribute('lang')!=l:p.click('#language')
 def shot(w,name):
  p.evaluate("scrollTo(0,0)")
  p.screenshot(path=out/(name+str(w)+'.png'),animations='disabled',full_page=True)
 for w,h,l in sizes:
  setup(w,h,l)
  shot(w,'start')
  assert p.locator('#brand img').evaluate('img=>img.complete && img.naturalWidth>0')
  assert p.evaluate('''() => {
    const rect = s => document.querySelector(s).getBoundingClientRect()
    const orb=rect('.hero .ball'), form=rect('.console'), menu=rect('.launch')
    return orb.width===orb.height && orb.width>=60 &&
      [...document.querySelectorAll('.launch button')].every(b=>b.offsetHeight>=68) &&
      (innerWidth<=880 ? menu.bottom<=form.top : (menu.right<=form.left || form.right<=menu.left))
  }'''), (w,l)
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 p.fill('#name','Sam');p.click('#start')
 p.click('#moreTools');p.click('#effects')
 for w,h,l in sizes:
  setup(w,h,l)
  if w==320:p.evaluate('''()=>{let b=document.createElement('button');b.id='playCustom';b.className='soft';b.textContent='sound'.repeat(24)+'.wav';document.querySelector('.tool-body').append(b)}''')
  else:p.evaluate("document.querySelector('#playCustom')?.remove()")
  shot(w,'fx')
  values=p.evaluate("""()=>{
   const r=document.querySelector('#react').getBoundingClientRect(),s=document.querySelector('#studio').getBoundingClientRect();
   return [r.width,r.height,...Array.from(document.querySelectorAll('#studio *')).filter(e=>{const b=e.getBoundingClientRect();return b.width&&(b.x<s.x-1||b.right>s.right+1||b.bottom>s.bottom+1||e.scrollWidth>e.clientWidth+3)}).map(e=>[e.id||e.className,e.clientWidth,e.scrollWidth])]
  }""")
  assert values==[42,42],(w,values)
  assert p.locator(".fx-grid button").evaluate_all("""els=>els.every(e=>{const box=e.getBoundingClientRect(),wave=e.querySelector("span").getBoundingClientRect();return wave.top-box.top>=10&&box.bottom-wave.bottom>=30})""")
  print(w,l,"OK")
 p.click('#hangup');p.click('#content .primary')
 b.close()
