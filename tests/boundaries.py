"""Local deterministic checks of transfer limits, expiry and adaptive video."""
from playwright.sync_api import sync_playwright,expect
from urllib.parse import urlsplit
import os

url=os.getenv("FJ_TEST_URL","http://127.0.0.1:3012/")
assert urlsplit(url).hostname=='127.0.0.1'
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    p=browser.new_page(locale="en-US",viewport={"width":360,"height":730},is_mobile=True,has_touch=True)
    p.goto(url)
    expect(p.locator('#start')).to_be_enabled()
    results=p.evaluate("""async()=>{
      const {Drop}=await import('/assets/v9/drop.js?v=9');
      const {Peer}=await import('/assets/v9/peer.js?v=9');
      const room={info:{selfProfile:null},peers:new Map(),studio:{send(){},tools:{refreshParty(){}}}};
      const transfer=new Drop(room);
      const mb=1024*1024;
      const limits=[transfer.valid({size:5*mb}),transfer.valid({size:5*mb+1})];
      room.info.selfProfile='17-1';
      limits.push(transfer.valid({size:10*mb}),transfer.valid({size:10*mb+1}));
      const peer={name:'Peer',id:'member',profile:'1-0'};
      for(const [profile,size] of [['1-0',5*mb+1],['1-1',10*mb+1],['1-1',10*mb]]){
        peer.profile=profile;transfer.receive(peer,{id:crypto.randomUUID(),op:'offer',size,name:'test.zip'})
      }
      const counts=[transfer.items.size];
      const item=[...transfer.items.values()][0];
      const original=Date.now;
      try{
        Date.now=()=>item.at+3599999;transfer.sweep();counts.push(transfer.items.size);
        Date.now=()=>item.at+3600000;transfer.sweep();counts.push(transfer.items.size);
      }finally{Date.now=original;transfer.close()}
      const values=[];
      const sender={track:{},getParameters:()=>({encodings:[{}]}),setParameters:async c=>values.push(c.encodings[0].maxBitrate)};
      const pc={events:{rate:()=>1200000},video:{sender},videoFactor:1,rateSamples:0};
      const step=loss=>Peer.prototype.adaptVideo.call(pc,[{type:'remote-inbound-rtp',kind:'video',fractionLost:loss}],{});
      await step(0);await step(.12);await step(.12);
      await step(.005);await step(.005);await step(.005);
      return {values,counts,limits};
    }""")
    assert results['limits']==[True,False,True,False]
    assert results['counts']==[1,1,0]
    assert results['values']==[1200000,840000,1020000],results
    print("5/10 MiB boundaries, receiving policy, expiration at exactly one hour and sustained-loss adaptation OK")
    p.reload()
    expect(p.locator('#start')).to_be_enabled()
    p.fill('#name','Mina');p.click('#start')
    p.click('#moreTools');p.click('#board')
    paper=p.locator('#paper')
    expect(paper).to_be_visible()
    paper.scroll_into_view_if_needed()
    rect=paper.bounding_box()
    cdp=p.context.new_cdp_session(p)
    def touch(event,delta=0):
        cdp.send("Input.dispatchTouchEvent",{
           "type":event,"touchPoints":[] if event=="touchEnd" else [
             {"id":i+1,"x":rect["x"]+rect["width"]/2+x,"y":rect["y"]+rect["height"]/2}
             for i,x in enumerate([-delta,delta])
           ]})
    touch("touchStart",36)
    touch("touchMove",52)
    touch("touchMove",81)
    touch("touchEnd")
    expect(p.locator('#zoomFit')).not_to_have_text('100%')
    expect(p.locator('#paper [data-shape]')).to_have_count(0)
    p.tap('#zoomFit')
    expect(p.locator('#paper')).to_have_attribute('viewBox','0 0 1200 800')
    p.tap('#draw-text')
    paper.tap()
    p.fill('#content input','برچسب')
    p.tap('#content .primary')
    expect(p.locator('#paper text')).to_have_text('برچسب')
    p.tap('#hangup');p.tap('#content .primary')
    expect(p.locator('#lobby')).to_be_visible()
    print("Two-finger pinch, no ghost strokes, fit, touch keyboard label and clean exit OK")
    browser.close()
