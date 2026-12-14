"""Use synthetic tones to measure gain and high-pass attenuation through the real graph."""
import os
from playwright.sync_api import sync_playwright,expect
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    p=b.new_page()
    p.goto(os.environ.get('FJ_TEST_URL','http://127.0.0.1:3012/'))
    expect(p.locator('#start')).to_be_enabled(timeout=25000)
    stats=p.evaluate("""async()=>{
        const {makeContext,capture}=await import('./assets/v6/voice.js?v=6');
        const ctx=makeContext();
        await ctx.resume();
        const results=[];
        for(const [frequency,gain,wind] of [[60,100,false],[60,100,true],[1000,100,true],[1000,50,true]]){
          const src=ctx.createOscillator(),level=ctx.createGain(),bus=ctx.createMediaStreamDestination();
          src.frequency.value=frequency;
          level.gain.value=.25;
          src.connect(level).connect(bus);
          src.start();
          navigator.mediaDevices.getUserMedia=async()=>bus.stream;
          const pipe=await capture(ctx,{wind,gain,noise:'off'},()=>{throw Error('Fallback')});
          const meter=ctx.createAnalyser();
          meter.fftSize=8192;
          ctx.createMediaStreamSource(pipe.stream).connect(meter);
          const buf=new Float32Array(meter.fftSize);
          await new Promise(resolve=>setTimeout(resolve,450));
          meter.getFloatTimeDomainData(buf);
          results.push(Math.sqrt(buf.reduce((s,x)=>s+x*x,0)/buf.length));
          src.stop();pipe.stop();
        }
        await ctx.close();
        return results;
    }""")
    print('RMS at 60 Hz before/after filter, then 1 kHz at full and half gain',stats)
    assert stats[0]>.1 and stats[1]<stats[0]/10 and stats[2]>.1
    assert .45<stats[3]/stats[2]<.55
    b.close()
