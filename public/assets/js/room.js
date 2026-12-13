import { $, el, icon, action, notify, modal } from './ui.js';
import { post, describe } from './api.js';
import * as audio from './audio.js';
import { Peer } from './peer.js';

const storageKey = 'fj-active';
export function savedRoom() {
    try { return JSON.parse(sessionStorage.getItem(storageKey)); } catch { return null; }
}
function saveRoom(room) {
    try {
        if (room) sessionStorage.setItem(storageKey,JSON.stringify(room));
        else sessionStorage.removeItem(storageKey);
    } catch { /* Storage can be disabled in private windows. */ }
}
function seat(name, self) {
    const box = el('div',undefined,'seat');
    const initial = el('div',Array.from(name.trim())[0],'avatar');
    const label = el('strong',name);
    label.dir = 'auto';
    box.append(initial,label,el('small',self?'شما':'در حال اتصال'));
    return box;
}
export class Room {
    constructor(info, ice, exit) {
        this.info = info;
        this.ice = ice;
        this.exit = exit;
        this.out = [];
        this.ack = 0;
        this.errors = 0;
        this.next = 0;
        this.done = false;
        this.self = seat(info.name,true);
        this.empty = action('دعوت از دوست','user-round-plus',()=>this.invite(),'seat empty');
        $('seats').replaceChildren(this.self,this.empty);
        $('chat').hidden = true;
        $('chatToggle').classList.remove('unread');
        $('chatToggle').setAttribute('aria-expanded','false');
        $('messages').replaceChildren();
        $('text').value = '';
        $('connectionNote').hidden = true;
        $('status').textContent = 'در انتظار نفر دوم';
        this.message('پیام‌ها فقط تا وقتی این صفحه باز است می‌مانند.');
        $('invite').onclick = () => this.invite();
        $('hangup').onclick = () => {
            modal('خروج از اتاق',el('p',this.info.owner ? 'با خروج تو اتاق برای هر دو نفر بسته می‌شود.' : 'می‌خواهی از اتاق خارج شوی؟'),
                action(this.info.owner ? 'بستن اتاق' : 'خروج','phone-off',()=>this.finish(true),'primary'));
        };
        $('toggle').onclick = () => {
            audio.unlock();
            if (audio.isDeaf()) audio.deafen(this.localChanged);
            audio.mic(!audio.wantsMic(),this.localChanged);
        };
        $('deaf').onclick = () => audio.deafen(this.localChanged);
        $('chatToggle').onclick = () => {
            $('chat').hidden = !$('chat').hidden;
            $('chatToggle').classList.remove('unread');
            $('chatToggle').setAttribute('aria-expanded',String(!$('chat').hidden));
            if (!$('chat').hidden) {
                $('text').focus();
                $('messages').scrollTop = $('messages').scrollHeight;
            }
        };
        $('send').onsubmit = event => {
            event.preventDefault();
            const value = $('text').value.trim();
            if (!value) return;
            if (!this.peer?.sendText(value)) return notify('اتصال پیام هنوز برقرار نیست.');
            this.message(value,'شما');
            $('text').value = '';
        };
        this.localChanged();
        this.ready(false);
        this.listen = () => {
            if (!document.hidden && !this.done) {
                if (Date.now() >= this.deadline) this.finish(false,describe(new Error('closed')));
                else this.soon();
            }
        };
        document.addEventListener('visibilitychange',this.listen);
        window.addEventListener('online',this.listen);
    }
    details() {
        return {member:this.info.member,epoch:this.info.epoch};
    }
    async start(resume) {
        if (resume) {
            const result = await post('resume',this.details());
            this.info.epoch = result.epoch;
        }
        saveRoom(this.info);
        this.guard(90);
        this.sync();
    }
    guard(ttl) {
        clearTimeout(this.expire);
        this.deadline = Date.now()+ttl*1000;
        this.expire = setTimeout(()=>this.finish(false,describe(new Error('closed'))),ttl*1000);
    }
    invite() {
        const url = new URL(location.pathname,location.origin);
        url.hash = this.info.code;
        const code = this.info.code.match(/.{1,4}/g).join('-');
        const copy = async (value, button) => {
            try {
                await navigator.clipboard.writeText(value);
                button.replaceChildren(icon('check'),'کپی شد');
            } catch {
                const input = el('input');
                input.readOnly = true;
                input.dir = 'ltr';
                input.value = value;
                $('content').append(input);
                input.select();
            }
        };
        const link = action('کپی لینک دعوت','link-2',()=>copy(url.href,link),'primary');
        const raw = action('کپی کد','copy',()=>copy(this.info.code,raw));
        modal('دعوت به اتاق',el('p','لینک را برای دوستت بفرست. اگر اتاق رمز دارد، رمز را جداگانه به او بده.'),link,el('code',code),raw);
    }
    localChanged = () => {
        const mic = !!audio.track()?.enabled;
        const deaf = audio.isDeaf();
        $('deaf').setAttribute('aria-pressed',String(deaf));
        $('deaf').replaceChildren(icon(deaf?'volume-x':'headphones'));
        $('toggle').setAttribute('aria-pressed',String(mic));
        $('toggle').title = mic?'خاموش کردن میکروفون':'روشن کردن میکروفون';
        $('toggle').replaceChildren(icon(mic?'mic':'mic-off'));
        this.self.querySelector('small').replaceChildren(icon(mic?'mic':'mic-off'),this.info.owner?'شما · میزبان':'شما');
        this.stopSelf?.();
        this.stopSelf = audio.meter(audio.localStream(),this.self);
        if (this.peer) {
            this.peer.replace().catch(()=>notify('تعویض میکروفون ممکن نشد.'));
            this.peer.publishMic();
        }
    };
    ready(available) {
        $('send').querySelector('button').disabled = !available;
        $('text').disabled = !available;
        $('text').placeholder = available ? 'پیام بنویس…' : 'در انتظار اتصال دوستت…';
    }
    message(body,author,incoming=false) {
        const line = el('p');
        if (author) {
            const header = el('small',author);
            header.prepend(el('time',new Date().toLocaleTimeString('fa-IR',{hour:'2-digit',minute:'2-digit'})));
            line.append(header);
        }
        const text = el('span',body);
        text.dir = 'auto';
        line.append(text);
        const log = $('messages');
        if (log.childElementCount>=150) log.firstChild.remove();
        log.append(line);
        log.scrollTop = log.scrollHeight;
        if (incoming && $('chat').hidden) $('chatToggle').classList.add('unread');
    }
    detach() {
        this.stopRemote?.();
        this.peer?.close();
        this.peer = null;
        this.out = [];
        this.ready(false);
        $('connectionNote').hidden = true;
        $('seats').replaceChildren(this.self,this.empty);
        $('status').textContent = 'در انتظار نفر دوم';
    }
    async roster(other) {
        if (this.peer && (other?.id !== this.peer.other.id || other?.epoch !== this.peer.other.epoch)) {
            this.message(this.peer.other.name+' از اتاق خارج شد.');
            this.detach();
        }
        if (!other || this.peer) return;
        this.message(other.name+' وارد اتاق شد.');
        const box = seat(other.name,false);
        $('seats').replaceChildren(this.self,box);
        const sub = box.querySelector('small');
        const state = value => {
            const connected = value==='connected';
            $('status').textContent = connected?'ارتباط برقرار است':value==='unreachable'?'اتصال ممکن نشد':value==='retry'?'تلاش دوباره…':'در حال اتصال…';
            if (!connected) sub.textContent = $('status').textContent;
            else sub.replaceChildren(icon(this.remoteMic?'mic':'mic-off'),other.owner?'میزبان':'مهمان');
            $('connectionNote').hidden = value!=='unreachable';
            $('connectionNote').textContent = 'مسیر مستقیمی برای صدا و پیام پیدا نشد. شبکه را تغییر بده و صفحه را تازه کن.';
        };
        this.remoteMic = false;
        state('connecting');
        this.peer = new Peer(other,this.info.owner,this.ice,{
            state,
            send: signal => { this.out.push(signal); this.soon(); },
            audio: stream => {
                this.stopRemote?.();
                this.stopRemote=audio.meter(stream,box);
            },
            ready: value => this.ready(value),
            mic: value => { this.remoteMic=value; state('connected'); },
            message: text => this.message(text,other.name,true)
        });
        await this.peer.start();
    }
    soon() {
        if (this.done || this.busy || this.errors) return;
        clearTimeout(this.timer);
        this.timer = setTimeout(()=>this.sync(),70);
    }
    async sync() {
        if (this.done || this.busy) return;
        this.busy = true;
        let delay = 900;
        const out = this.out.slice(0,16);
        const to = this.peer?.other;
        try {
            const data = await post('sync',{...this.details(),ack:this.ack,out,to:to?.id,toEpoch:to?.epoch});
            if (this.done) return;
            this.out.splice(0,out.length);
            this.ack = 0;
            this.guard(data.ttl);
            if (this.errors) {
                $('status').textContent = !this.peer ? 'در انتظار نفر دوم' :
                    this.peer.pc.connectionState==='connected'?'ارتباط برقرار است':'در حال اتصال…';
            }
            this.errors = 0;
            await this.roster(data.peers[0]);
            for (const signal of data.signals) {
                if (this.done) return;
                try {
                    if (signal.sender === this.peer?.other.id) await this.peer.receive(JSON.parse(signal.payload));
                } catch { if (!this.done) $('status').textContent = 'اتصال ناپایدار است'; }
                this.ack = signal.seq;
            }
            delay = this.out.length ? 80 : this.peer?.pc.connectionState==='connected' ? 3700 : 850;
        } catch (error) {
            if (['closed','replaced','session'].includes(error.message)) return this.finish(false,describe(error));
            if (error.message==='stale') {
                this.detach();
                delay = 200;
            } else {
                this.errors++;
                delay = Math.max(1000*error.retry || 0,Math.min(15000,900*2**this.errors));
                $('status').textContent = 'ارتباط با سرور قطع شد. تلاش دوباره…';
            }
        } finally {
            this.busy = false;
            if (!this.done) this.timer=setTimeout(()=>this.sync(),delay+Math.random()*120);
        }
    }
    finish(send, reason) {
        if (this.done) return;
        this.done = true;
        if (send) post('leave',this.details()).catch(()=>notify('سرور در دسترس نیست. نشست به‌زودی منقضی می‌شود.'));
        clearTimeout(this.expire);
        clearTimeout(this.timer);
        document.removeEventListener('visibilitychange',this.listen);
        window.removeEventListener('online',this.listen);
        this.stopSelf?.();
        this.detach();
        audio.stop();
        $('modal').close();
        $('content').replaceChildren();
        $('messages').replaceChildren();
        $('seats').replaceChildren();
        saveRoom(null);
        this.exit();
        if (reason) notify(reason);
    }
}
