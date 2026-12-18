(() => {
  if (location.origin !== 'https://fj.jx3.ir' || window !== top) return;
  window.fjShopObserver?.disconnect();
  let port, busy = false, timer;
  const t = (fa,en) => document.documentElement.lang.startsWith('fa') ? fa : en;
  const plans = [[1,150000],[3,300000],[6,500000],[12,950000],[20,3000000]];
  const el = (tag,text,cls='') => Object.assign(document.createElement(tag),{textContent:text,className:cls});
  const msg = el('small','','fineprint');
  msg.setAttribute('role','status');
  const buy = el('button',t('پرداخت با مایکت','Pay with Myket'),'primary');
  const restore = el('button',t('بازیابی خرید مایکت','Restore Myket purchases'),'soft');
  const hint = () => t('هر ماه ۳۰ روز است. پرداخت فقط از طریق مایکت انجام می‌شود.','Each month is 30 days. Checkout is through Myket only.');
  const fail = () => t('خرید تأیید نشد. با حساب اصلی، بازیابی خرید را بزنید.','Purchase not confirmed. Restore with the original account.');
  function state(text,lock=false) {
    clearTimeout(timer);
    msg.textContent=text;
    busy=buy.disabled=restore.disabled=select.disabled=lock;
    if(lock)timer=setTimeout(()=>state(fail()),120000);
  }
  async function api(data) {
    const {csrf}=await (await fetch('/api.php',{cache:'no-store'})).json();
    const r=await fetch('/myket.php',{method:'POST',headers:{'Content-Type':'application/json','X-FJ-CSRF':csrf},body:JSON.stringify(data)});
    if(!r.ok)throw Error();
    return r.json();
  }
  window.addEventListener('message',e=>{
    if(e.data!=='fj-myket'||!e.ports[0])return;
    port=e.ports[0];
    port.onmessage=async ({data})=>{
      if(data==='unavailable')return state(t('مایکت را از myket.ir نصب یا به‌روز کنید.','Install or update Myket from myket.ir.'));
      if(data==='cancel')return state(t('پرداخت لغو شد.','Payment cancelled.'));
      try {
        const receipts=JSON.parse(data);
        if(!receipts.length)return state(t('خرید در انتظاری پیدا نشد.','No pending purchases found.'));
        state(t('بررسی رسید…','Checking receipt…'),true);
        let paid=0, pending=false;
        for(const {raw,signature} of receipts) {
          if(!raw||!signature)continue;
          try {const result=await api({raw,signature}); if(result.paid)paid++; if(result.pending)pending=true;}catch{}
        }
        if(pending)return state(t('پرو فعال شد. برای تکمیل ثبت در مایکت، بازیابی خرید را بزنید.','Pro activated. Restore purchases to finish Myket processing.'));
        state(paid?t('خرید تأیید شد. برای نمایش وضعیت جدید، برنامه را دوباره باز کنید.','Purchase verified. Reopen the app to refresh Pro status.'):fail());
      }catch{state(fail());}
    };
  });
  const select = el('select','');
  function translate(){
  buy.textContent=t('پرداخت با مایکت','Pay with Myket');
  restore.textContent=t('بازیابی خرید مایکت','Restore Myket purchases');
  const current=select.value;
  select.replaceChildren();
  select.setAttribute('aria-label',t('مدت اشتراک','Plan'));
  for(const [id,rial] of plans) {
    const title=id===20?t('دائمی','Lifetime'):t(id.toLocaleString('fa-IR')+' ماهه',id+(id===1?' month':' months'));
    select.add(new Option(title+' — '+t((rial/10).toLocaleString('fa-IR')+' تومان','IRR '+rial.toLocaleString('en-US')),String(id)));
  }
  if(current)select.value=current;
  }
  buy.onclick=async ()=>{
    if(busy)return; if(!port)return state(fail());
    const sku=select.value;
    state(t('اتصال به مایکت…','Connecting to Myket…'),true);
    try { const {payload}=await api({sku});port.postMessage(sku+':'+payload); } catch {state(t('اتصال برقرار نشد. ورود به حساب را بررسی کنید.','Check your sign-in and connection.'));}
  };
  restore.onclick=()=>{if(port&&!busy){state(t('بازیابی…','Restoring…'),true);port.postMessage('restore');}};
  function swap() {
    const box=document.getElementById('content');
    if(!box?.querySelector('#planMonths'))return;
    translate();
    const tag=box.querySelector('.identity');
    const login=box.querySelector('button.primary');
    const nodes=[...box.children].slice(0,[...box.children].indexOf(box.querySelector('#planMonths').parentElement));
    if(!busy)state(hint());
    const label=el('label',t('اشتراک مایکت','Myket plan'),'editor');
    label.append(select);
    box.replaceChildren(...nodes,label,...(tag?[tag,buy,restore]:[login||el('small',t('ابتدا وارد شوید.','Sign in first.'))]),msg);
  }
  window.fjShopObserver=new MutationObserver(swap);
  window.fjShopObserver.observe(document.documentElement,{childList:true,subtree:true});
  swap();
})();
