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
  button=p.locator('#desktopDownload')
  expect(button).to_have_text('Download for Windows' if l=='en' else 'دانلود برای ویندوز')
  button.click()
  downloads=p.locator('.desktop-downloads')
  expect(downloads).to_be_visible()
  prefix='https://github.com/Daronely/FJRoom/releases/'
  for filename in ('FJRoom-Setup-x64.exe','FJRoom-Portable-x64.zip','SHA256SUMS'):
   anchor=downloads.locator(f'a[download="{filename}"]')
   expect(anchor).to_have_attribute('href',prefix+'download/desktop-1.1.1/'+filename)
  expect(downloads.locator('a[target="_blank"]')).to_have_attribute('href',prefix+'tag/desktop-1.1.1')
  assert p.locator('#content').evaluate('e=>e.scrollWidth<=e.clientWidth+1'),(w,l)
  p.screenshot(path=out/('download'+str(w)+'.png'),animations='disabled')
  p.click('#close')
  p.evaluate('scrollTo(0,0)')
 # Check animated centers against the painted ellipse, in the ring's own coordinates.
 # A separate orbit with a different angle or size cannot pass this test.
 for motion in ('no-preference', 'reduce'):
  p.emulate_media(reduced_motion=motion)
  for w,h,l in sizes+[(881,640,'fa'), (1440,900,'en'), (1920,1080,'fa')]:
   setup(w,h,l)
   result=p.evaluate("""()=>{
    const points=[...document.querySelectorAll('.orbit > *')].filter(e=>e.offsetWidth)
    const moving=points.flatMap(e=>e.getAnimations().filter(a=>a.animationName==='ring-path'))
    const rect=e=>e.getBoundingClientRect()
    let worst=0, clearance=Infinity
    const travel=new Map(points.map(point=>[point,[]]))
    // Sample in one synchronous frame. Calling play() here can detach an
    // animation from the CSS media query in older Chromium versions.
    const steps=moving.length?24:1
    for(let i=0;i<steps;i++){
      for(const a of moving)a.currentTime=a.effect.getTiming().duration*i/steps
      for(const point of points){
        const rail=point.parentElement, box=rect(rail), dot=rect(point)
        const css=getComputedStyle(rail), rx=parseFloat(css.width)/2, ry=parseFloat(css.height)/2
        const local=new DOMMatrix(css.transform).inverse().transformPoint({
          x:dot.x+dot.width/2-box.x-box.width/2, y:dot.y+dot.height/2-box.y-box.height/2
        })
        const error=Math.abs(Math.hypot(local.x/rx,local.y/ry)-1)*Math.max(rx,ry)
        worst=Math.max(worst,error)
        travel.get(point).push(local.x/rx)
        if(point.matches('span')){
          const ball=rect(document.querySelector('.ball'))
          clearance=Math.min(clearance,rect(document.querySelector('#title')).top-dot.bottom,
            Math.hypot(local.x,local.y)-point.offsetWidth/2-ball.width/2)
        }
      }
    }
    const span=Math.min(...[...travel.values()].map(xs=>Math.max(...xs)-Math.min(...xs)))
    return {worst, clearance, span, count:points.length, moving:moving.length}
   }""")
   assert result['count']==(5 if w>880 else 2),(w,l,motion,result)
   assert result['moving']==(5 if motion=='no-preference' and w>880 else 0),(w,l,motion,result)
   if result['moving']:assert result['span']>1.95,(w,l,motion,result)
   assert result['worst']<1.5 and result['clearance']>=0,(w,l,motion,result)
 print('Orbit travel, centers and title clearance OK')
 # The author action is below the fold on a short screen.
 for w,h,l in [(1280,550,'en'),(320,510,'fa')]:
  setup(w,h,l)
  p.evaluate('scrollTo(0,document.documentElement.scrollHeight)')
  p.click('#author')
  frame=p.locator('#modal')
  expect(frame).to_be_visible()
  for bottom in (False,True):
   if bottom:p.locator('#content').evaluate('e=>e.scrollTop=e.scrollHeight')
   box=frame.bounding_box()
   assert box['y']>=8 and box['y']+box['height']<=h-8,(w,l,box)
   expect(p.locator('#close')).to_be_in_viewport(ratio=1)
  p.click('#close')
 print('Viewport anchoring after scrolling to footer OK')
 p.fill('#name','Sam');p.click('#start')
 # Measure text and pseudo-element separately, without changing connection state.
 for w,h,l in sizes:
  setup(w,h,l)
  gaps=p.evaluate("""()=>{
    const status=document.querySelector('#status'), copy=status.cloneNode()
    copy.classList.add('connected')
    copy.textContent=document.dir==='rtl'?'متصل':'Connected'
    status.replaceWith(copy)
    const rtl=getComputedStyle(copy).direction==='rtl', range=document.createRange()
    range.selectNodeContents(copy)
    const dot=parseFloat(getComputedStyle(copy, '::before').width)
    const text=range.getBoundingClientRect(), box=copy.getBoundingClientRect()
    const gap=(rtl?box.right-text.right:text.left-box.left)-dot
    copy.replaceWith(status)
    const rect=s=>document.querySelector(s).getBoundingClientRect()
    const meta=rect('.room-meta'), timer=rect('.room-meta>span:last-child')
    return [gap,rtl?timer.left-meta.left:meta.right-timer.right,
            rect('.viewrow').top-rect('.studio-tools').bottom,
            rect('#seats').top-rect('.viewrow').bottom]
  }""")
  assert 7<=gaps[0]<=9 and abs(gaps[1])<=1 and min(gaps[2:])>=9,(w,l,gaps)
 print('Bilingual status, clock and row spacing OK')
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
