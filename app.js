'use strict';
const $=id=>document.getElementById(id);
const measure=document.createElement('div');
measure.style.cssText="display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden";
measure.append(document.createElement('div'),document.createElement('div'));document.body.append(measure);
if(measure.scrollHeight!==1)document.body.classList.add('nogap');
measure.remove();
const paths={
 settings:'<path d="M4 7h8m4 0h4M4 17h3m4 0h9"/><circle cx="14" cy="7" r="2.5"/><circle cx="9" cy="17" r="2.5"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4m8-4v4"/>',
 left:'<path d="m14 6-6 6 6 6"/>',right:'<path d="m10 6 6 6-6 6"/>',
 stack:'<path d="M2 7 12 2l10 5-10 5L2 7zm0 5 10 5 10-5M2 17l10 5 10-5"/>',
 wallet:'<path d="M20 9V6H5a2 2 0 0 1 0-4h12v4M3 4v14a2 2 0 0 0 2 2h15v-5"/><path d="M17 10h4v5h-4a2.5 2.5 0 1 1 0-5Z"/>',
 bolt:'<path d="M14 2 4 14h7l-1 8 10-13h-7Z"/>',
 refresh:'<path d="M3.2 10a9 9 0 1 1 .4 5M3 4v6h6"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
 import:'<path d="M12 15V3M7 8l5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
 cube:'<path d="m12 2 9 5v10l-9 5-9-5V7Zm0 20V12L3 7m9 5 9-5M7.5 4.5l9 5"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.5"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>'
};
const icon=name=>'<span class="icon" aria-hidden="true"><svg viewBox="0 0 24 24">'+paths[name]+'</svg></span>';
document.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon));
document.querySelectorAll('[data-close]').forEach(e=>e.onclick=()=>e.closest('dialog').close());
const action='更新';
$('sync').innerHTML=icon('refresh')+'<span class="btntext">'+action+'</span>';
$('sync').title=action;$('sync').setAttribute('aria-label',action);
$('waves').innerHTML='<svg viewBox="0 0 380 170" preserveAspectRatio="none"><defs><linearGradient id="wave" x1="0" x2="1" y1="0" y2="0"><stop stop-color="#ed82bc" stop-opacity="0"/><stop offset=".37" stop-color="#fc77af" stop-opacity=".44"/><stop offset=".69" stop-color="#ffa2c7" stop-opacity=".95"/><stop offset="1" stop-color="#ce80e5" stop-opacity=".76"/></linearGradient></defs><g fill="none" stroke="url(#wave)" stroke-width="1">'+Array.from({length:36},(_,j)=>'<path d="M128 '+(198+j)+' C 234 '+(180-j*4.2)+' 265 '+(50+j*5.6)+' 325 '+(87+j*1.65)+' S 398 '+(36-j*2.8)+' 427 '+(22-j*1.3)+'"/>').join('')+'</g></svg>';
const day=86400000,hour=3600000,zone=hour*8,fx=7.8,iso=x=>new Date(x).toISOString().slice(0,10);
const dayAt=x=>Date.parse(iso(x+zone)),pad=n=>String(n).padStart(2,'0');
const num=x=>x.toLocaleString('en-US'), money=x=>x.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const price=(x,s='US$')=>x>0&&x<.005?'&lt; '+s+'0.01':s+money(x);
const compact=x=>x>=1e9?+(x/1e9).toFixed(2)+'B':x>=1e6?+(x/1e6).toFixed(2)+'M':x>=1e3?+(x/1e3).toFixed(1)+'K':+x.toFixed(3)+'';
const pct=(a,b)=>b?(100*a/b).toFixed(1)+'%':'—';
const stamp=x=>new Date(x+zone).toISOString().slice(0,16).replace('T',' ');
const colors=['#8171da','#ed749f','#f3b65e'],labels=['一般輸入','快取輸入','輸出'];
const key=i=>'<span class="key"><i class="dot" style="background:'+colors[i]+'"></i>'+labels[i]+'</span>';
let mode=2,metric=0,anchor=null,data=null,offline=false,busy=false,active=null,noticeTimer,nextScan;
let checkedAt=0, cached=false;
function tip(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('toast').hidden=true,3500)}
function valid(d){
 if(!d||d.sample||d.format!=='hime-meter-v2'||!Array.isArray(d.rows)||d.rows.length>450000||!Number.isSafeInteger(d.updated)||d.updated<946684800000||d.updated>4102444800000)throw Error('不是有效快照');
 const count=n=>Number.isSafeInteger(n)&&n>=0;
 if(![d.files,d.bad,d.estimated,d.duplicates].every(count))throw Error('快照缺少統計');
 const rows=d.rows.map(row=>{
  if(!Array.isArray(row)||row.length!==6)throw Error('快照格式不符');
  const [h,m,i,c,o,u]=row;
  if(typeof h!=='string'||!/^20\d\d-\d\d-\d\dT[0-2]\d$/.test(h)||Number(h.slice(-2))>23||!Number.isFinite(Date.parse(h+':00Z'))||typeof m!=='string'||!/^[a-zA-Z0-9._-]{1,80}$/.test(m)||![i,c,o].every(count)||(u!==null&&(!Number.isFinite(u)||u<0)))throw Error('快照內容錯誤');
  return [h,m,i,c,o,u];
 });
 return {format:d.format,updated:d.updated,files:d.files,bad:d.bad,estimated:d.estimated,duplicates:d.duplicates,rows,sample:d.sample===true};
}
function setData(d){
 data=valid(d);
 const cutoff=stamp(data.updated).slice(0,13).replace(' ','T');
 const n=data.rows.length;
 data.rows=data.rows.filter(r=>r[0]<=cutoff);
 data.bad+=n-data.rows.length;
 data.rows.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
}
function range(at,step=0){
 let t=new Date(at),m=d=>Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+d,1);
 let s=mode===2?m(step):mode===1?at+(7*step-(t.getUTCDay()+6)%7)*day:at+step*day;
 return [s,mode===2?m(step+1):s+(mode===1?7:1)*day];
}
function periodName(t,e){
 const a=new Date(t),b=new Date(e-day),y=a.getUTCFullYear(),m=a.getUTCMonth()+1,d=a.getUTCDate();
 if(mode===2)return y+' 年 '+m+' 月';
 if(mode===1)return y+'/'+pad(m)+'/'+pad(d)+' – '+(y!==b.getUTCFullYear()?b.getUTCFullYear()+'/':'')+pad(b.getUTCMonth()+1)+'/'+pad(b.getUTCDate());
 return y+' 年 '+m+' 月 '+d+' 日';
}
const latest=()=>data?dayAt(data.updated):dayAt(Date.now());
const first=()=>data?.rows?.length?Date.parse(data.rows[0][0].slice(0,10)):latest();
function select(id,which){[...$(id).children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===which)))}
function empty(){return {v:[0,0,0],n:0,usd:0,miss:0}}
function add(a,i,c,o,u){a.v[0]+=i;a.v[1]+=c;a.v[2]+=o;a.n+=i+c+o;if(u===null)a.miss+=i+c+o;else a.usd+=u}
function aggregate(at){
 const [start,end]=range(at),[old]=range(at,-1),unit=mode?day:hour,cap=data.updated+zone;
 const bins=Array.from({length:(end-start)/unit},(_,j)=>({...empty(),t:start+j*unit}));
 const a=empty(),models=new Map();
 // Match the elapsed hours of the previous period if this one is incomplete.
 let prev=0,prevEnd=cap<end?Math.min(start,old+(Math.floor((cap-start)/hour)+1)*hour):start;
 for(const [h,m,i,c,o,u] of data.rows){
   let t=Date.parse(h+':00Z');
   if(t>=old&&t<prevEnd)prev+=i+c+o;
   if(t<start||t>=end||t>cap)continue;
   if(!models.has(m))models.set(m,empty());
   for(const part of [a,bins[Math.floor((t-start)/unit)],models.get(m)])add(part,i,c,o,u);
 }
 return {...a,bins,start,end,prev,old,models:[...models.entries()].sort((a,b)=>b[1].n-a[1].n)};
}
function fit(){
 for(const n of document.querySelectorAll('.number')){
  n.style.fontSize='';
  let font=parseFloat(getComputedStyle(n).fontSize);
  while(n.scrollWidth>n.clientWidth+1&&font>15){font-=1;n.style.fontSize=font+'px'}
 }
}
function render(){
 const now=latest(),at=anchor===null?now:Math.max(first(),Math.min(now,anchor));
 const [start,end]=range(at);
 $('date').innerHTML=icon('calendar')+periodName(start,end);
 $('prev').disabled=!data||start<=first();$('next').disabled=!data||end>now;$('date').disabled=!data;
 select('modes',mode);select('metric',metric);
 const old=Date.now()-data.updated>2*60000;
 const state=offline?'連線中斷':cached?'快取快照':old?'上次快照':'已同步';
 $('status').className='status '+(offline||cached||old?'off':'live');
 $('status').innerHTML='<span class="pulse"></span><b>'+state+'</b><time> · '+stamp(data.updated).slice(old?5:11)+'</time>';
 $('syncNote').textContent='統計截至 '+stamp(data.updated).slice(5)+' · 上次查詢 '+stamp(checkedAt).slice(11);
 const a=active=aggregate(at),[i,c,o]=a.v,priced=a.n>a.miss;
 let notes=[];
 if(offline)notes.push('連線失敗，顯示 '+stamp(data.updated)+' 的快照。');
 else if(cached)notes.push('正在使用 GitHub 快取，統計截至 '+stamp(data.updated)+'，更新可能延遲。');
 else if(old)notes.push(stamp(checkedAt).slice(11)+' 已查詢 GitHub，最新統計截至 '+stamp(data.updated)+'。電腦每分鐘檢查一次，用量沒變時會保留上次的時間。');
 if(!data.rows.length)notes.push('未找到 Token 記錄。請確認使用 Codex 的 Windows 帳戶和 CODEX_HOME。');
 else if(!a.n)notes.push('所選時段沒有用量記錄。');
 if(a.miss)notes.push(num(a.miss)+' 個 Token 未計價。'+(priced?'金額只涵蓋有單價的型號。':''));
 if(data.bad)notes.push('掃描時略過 '+num(data.bad)+' 個無法讀取的檔案或事件。');
 $('alert').textContent=notes.join(' ');
 $('total').textContent=num(a.n);
 const label=['前一天','上週','上月'][mode]+(end>data.updated+zone?'同期':'');
 let delta=a.prev?100*(a.n/a.prev-1):0;
 $('compare').innerHTML=a.prev&&a.old>=first()?'<span class="'+(delta>=0?'pos':'neg')+'">'+(delta>=0?'+':'−')+num(+Math.abs(delta).toFixed(1))+'%</span> 較'+label+' · Tokens':'Tokens · '+(mode===0?'當日':mode===1?'當週':'當月')+'合計';
 $('costTitle').textContent=a.miss&&priced?'API 費用（部分）':'等值 API 費用';
 $('cost').innerHTML=priced?(a.usd>0&&a.usd<.005?'&lt; ':'')+'<span class="unit">US$</span>'+money(a.usd>0&&a.usd<.005 ? .01 : a.usd):a.n?'未計價':'—';
 $('hkd').innerHTML=priced?'約 <b>'+price(a.usd*fx,'HK$')+'</b>':a.n?'缺少型號單價':'尚無記錄';
 $('ratio').innerHTML=i+c?(100*c/(i+c)).toFixed(1)+'<span class="pct">%</span>':'—';
 $('cached').innerHTML='命中 <b>'+num(c)+'</b><span class="wide"> Tokens</span>';
 $('foot').textContent='香港時間 · 星期一開始計週 · '+(data.sample?'示範數據':num(data.files)+' 份記錄');
 breakdown(a);chart(a);modelRows(a);fit();
}
function breakdown(a){
 let offset=0;
 const arcs=a.v.map((v,j)=>{
   const share=a.n?100*v/a.n:0,gap=a.v.filter(Boolean).length>1?Math.min(.75,share*.1):0;
   const tag=share?'<circle cx="60" cy="60" r="51" stroke="'+colors[j]+'" fill="none" stroke-width="15" pathLength="100" stroke-dasharray="'+(share-gap)+' '+(100-share+gap)+'" stroke-dashoffset="'+(-offset)+'"/>':'';
   offset+=share;return tag;
 }).join('');
 $('donut').innerHTML='<svg aria-hidden="true" viewBox="0 0 120 120"><circle cx="60" cy="60" r="51" stroke="#f3f2f6" fill="none" stroke-width="15"/>'+arcs+'</svg><center><b>'+compact(a.n)+'</b>Tokens</center>';
 $('detail').innerHTML=a.v.map((v,j)=>'<div>'+key(j)+'<b>'+num(v)+'</b><span>'+pct(v,a.n)+'</span></div>').join('');
}
function modelRows(a){
 $('modelCount').textContent=a.models.length+' 個型號';
 $('models').innerHTML=a.models.map(([name,b])=>'<div class="modelrow"><div class="rowname"><span class="micon">'+icon('cube')+'</span><span>'+(name==='unknown'?'未知型號':name)+'</span></div><div>'+num(b.n)+'<span class="mob"> Tokens · '+pct(b.n,a.n)+'</span></div><div class="share"><div class="meter"><div style="width:'+pct(b.n,a.n)+'"></div></div><span>'+pct(b.n,a.n)+'</span></div><div>'+(b.miss?'未計價':price(b.usd))+'</div><div>'+(b.miss?'—':price(b.usd*fx,'HK$'))+'</div></div>').join('')||'<div style="padding:22px 24px;color:var(--dim)">此時段沒有模型記錄</div>';
 $('csv').disabled=!a.n;
}

function chart(a){
 const plot=$('plot'),factor=metric===2?fx:1,symbol=metric===2?'HK$':'US$';
 const value=b=>metric?b.usd*factor:b.n,fmt=v=>metric?price(v,symbol):num(v);
 const max=Math.max(...a.bins.map(value));
 const base=10**Math.floor(Math.log10(max/4||1)),step=([1,1.25,1.5,2,2.5,3,4,5,6,8,10].find(f=>f*base>=max/4)||10)*base;
 const limit=step*4;
 const tlabel=b=>mode?(new Date(b.t).getUTCMonth()+1)+' 月 '+new Date(b.t).getUTCDate()+' 日':pad(new Date(b.t).getUTCHours())+':00';
 $('trendTitle').textContent=(mode?'每日':'每小時')+(metric?'費用':'用量');
 $('trendSub').innerHTML=metric&&a.n===a.miss&&a.n?'未計價':max?'最高 '+fmt(max)+(metric&&a.miss?' · 部分估算':''):'此時段沒有用量';
 $('legend').innerHTML=metric?'<span class="key"><i class="dot" style="background:#8171da"></i>等值 API 費用 ('+(metric===2?'HKD':'USD')+')</span>':labels.map((_,j)=>key(j)).join('');
 let grid=Array.from({length:5},(_,j)=>'<div class="gridline" style="bottom:'+j*25+'%"><span class="tick">'+(j&&j*step<.001?(j*step).toExponential(0):compact(j*step))+'</span></div>').join('');
 const last=a.bins.length-1;
 const bars=a.bins.map((b,j)=>{
  const short=mode===0?pad(j):mode===1?'週'+'一二三四五六日'[j]:j+1;
  const want=mode===1||j===0||j===last||(mode===0?j%4===0:j%5===4&&last-j>=3);
  const height=value(b)?Math.max(.9,value(b)*100/limit):0;
  const title=b.t>data.updated+zone?'尚未同步':!b.n?'沒有用量':metric&&b.n===b.miss?'未計價':metric?symbol+money(value(b))+(b.miss?' 部分計價':''):num(b.n)+' Tokens';
  const segments=metric?'<i style="height:100%;background:#8171da"></i>':b.v.map((v,x)=>'<i style="background:'+colors[x]+';height:'+100*v/(b.n||1)+'%"></i>').join('');
  return '<button aria-label="'+tlabel(b)+' '+title+'" class="bar" data-bin="'+j+'"><span class="col" style="height:'+height+'%">'+segments+'</span>'+(want?'<span class="xlabel">'+short+'</span>':'')+'</button>';
 }).join('');
 plot.innerHTML=grid+'<div class="bars">'+bars+'</div><div class="tip" hidden></div>'+(max?'':'<div class="nochart" style="pointer-events:none"><span>'+(a.n?'未計價':'暫無記錄')+'</span></div>');
 const tooltip=plot.querySelector('.tip'),holder=plot.querySelector('.bars');
 let picked=null;
 function hide(){tooltip.hidden=true;holder.classList.remove('inspect');holder.querySelector('.picked')?.classList.remove('picked')}
 function show(j){
  if(j===null){hide();return}
  hide();
  const b=a.bins[j],btn=holder.children[j];
  holder.classList.add('inspect');btn.classList.add('picked');
  let body=b.t>data.updated+zone?'尚未同步':!b.n?'沒有用量記錄':metric&&b.n===b.miss?'未計價':fmt(value(b))+(metric?'':' Tokens');
  tooltip.innerHTML='<small>'+tlabel(b)+'</small><strong>'+body+'</strong>'+(b.n&&!metric?b.v.map((v,i)=>'<div class="between">'+key(i)+'<span>'+num(v)+'</span></div>').join(''):'')+(b.n&&metric&&b.miss&&b.n!==b.miss?'<small>部分估算</small>':'');
  tooltip.hidden=false;
  const w=tooltip.offsetWidth/2,left=btn.offsetLeft+btn.offsetWidth/2;
  tooltip.style.left=Math.max(w,Math.min(left,plot.clientWidth-w))+'px';
 }
 [...holder.children].forEach((btn,j)=>{
  btn.onpointerenter=ev=>{if(ev.pointerType==='mouse')show(j)};
  btn.onfocus=()=>{if(window.CSS?.supports('selector(:focus-visible)')&&btn.matches(':focus-visible'))show(j)};
  btn.onblur=()=>{if(picked===null)hide()};
  btn.onclick=()=>{picked=picked===j?null:j;show(picked)};
 });
 holder.onpointerleave=()=>show(picked);
 document.onpointerdown=ev=>{if(!plot.contains(ev.target)){picked=null;hide()}};
}
function saveFile(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),40000);
}
$('csv').onclick=()=>{
 if(!active?.n)return;
 const csv=[['開始日期','結束日期','模型','一般輸入','快取輸入','輸出','總 Token','估算 USD','估算 HKD','未計價 Token','統計截至 HKT','來源']];
 for(const [m,b] of active.models)csv.push([iso(active.start),iso(Math.min(active.end-day,latest())),/^[=+@-]/.test(m)?"'"+m:m,...b.v,b.n,b.miss?'':b.usd.toFixed(6),b.miss?'':(b.usd*fx).toFixed(6),b.miss,stamp(data.updated),data.sample?'示範':'Codex']);
 saveFile(new Blob(['\uFEFF'+csv.map(r=>r.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),'HimeMeter-'+(data.sample?'Demo-':'')+iso(active.start)+'-'+['Day','Week','Month'][mode]+'.csv');
};
$('save').onclick=()=>{if(data)saveFile(new Blob([JSON.stringify(data)],{type:'application/json'}),'HimeMeter-'+(data.sample?'Demo-':'')+iso(latest())+'.json')};
function updateInfo(){
 const row=(x,y)=>'<div class="between"><span>'+x+'</span><b>'+y+'</b></div>';
 $('summary').innerHTML=data?row(data.sample?'示範時間':'統計截至',stamp(data.updated))+row('工作階段',num(data.files))+row('略過重複檔案',num(data.duplicates))+row('推算事件',num(data.estimated))+row('未讀取檔案或事件',num(data.bad)):'尚未取得資料';
 $('source').textContent='上次成功查詢 GitHub 的時間是 '+stamp(checkedAt)+'。電腦每分鐘掃描本機 Codex 記錄，統計有變化或香港日期更替時才上傳。網頁在前景每分鐘查詢一次。按「更新」可立即查詢 GitHub，無法啟動電腦掃描。';
 $('privacy').textContent='解密後的統計只在此分頁使用。下載的 CSV 和 JSON 是明文，請妥善保管。鎖定會移除這個瀏覽器記住的金鑰。';
}
$('info').onclick=$('detailBtn').onclick=()=>{updateInfo();$('prefs').showModal()};
function jump(t){anchor=t>=latest()?null:Math.max(first(),t);render()}
$('date').onclick=()=>{
 const cal=$('calendar');cal.max=iso(latest());cal.min=iso(Math.min(first(),latest()));cal.value=iso(Math.max(first(),anchor??latest()));
 $('shortcuts').textContent='';
 const shortcuts=[['最近同步日',latest()],['7 天前',latest()-7*day],['最早記錄',first()]];
 for(let [label,t] of shortcuts){
  if(t<first())continue;
  let b=document.createElement('button');b.className='linkbtn';b.textContent=label;b.onclick=()=>{cal.value=iso(t)};$('shortcuts').append(b);
 }
 $('pick').showModal();
};
$('go').onclick=()=>{const cal=$('calendar');if(cal.value&&cal.reportValidity()){jump(Date.parse(cal.value));$('pick').close()}};
$('prev').onclick=()=>jump(range(anchor??latest())[0]-day);
$('next').onclick=()=>jump(range(anchor??latest())[1]);
[...$('modes').children].forEach((b,j)=>b.onclick=()=>{mode=j;render()});
[...$('metric').children].forEach((b,j)=>b.onclick=()=>{metric=j;if(active)chart(active);select('metric',metric)});
window.addEventListener('resize',fit);

// Only the encrypted object can be fetched. The local test server uses a disposable fixture.
const local = ['127.0.0.1','localhost'].includes(location.hostname);
const contents = 'https://api.github.com/repos/himeworkshop/HimeMeter/contents/usage.bin?ref=snapshots';
const mirror = 'https://raw.githubusercontent.com/himeworkshop/HimeMeter/snapshots/usage.bin';
const header = new TextEncoder().encode('HimeMeter/1');
let accessKey = null, locked = false;
let apiRetryAt = 0;

async function readKey(text){
 if(!/^[A-Za-z0-9_-]{43}$/.test(text))throw Error('請貼上完整的 43 字元解鎖金鑰。');
 const raw=Uint8Array.from(atob(text.replace(/-/g,'+').replace(/_/g,'/')+'='),x=>x.charCodeAt(0));
 return crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);
}

// Keep only a non-extractable key, and only after the user opts in.
function savedKey(action,value){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open('HimeMeter.Pages.v1',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('keys');
  request.onerror=request.onblocked=()=>reject(Error('儲存空間無法使用'));
  request.onsuccess=()=>{
   const db=request.result;
   try{
    const tx=db.transaction('keys',action==='read'?'readonly':'readwrite');
    const store=tx.objectStore('keys');
    const op=action==='read'?store.get('viewer'):action==='save'?store.put(value,'viewer'):store.delete('viewer');
    tx.oncomplete=()=>resolve(op.result);
    tx.onabort=()=>reject(tx.error);
   }catch(e){reject(e)}finally{db.close()}
  };
 });
}

async function download(k,force){
 // A branch URL on the raw CDN can serve an older commit from another region.
 // Prefer the Contents API and keep a labelled fallback for API limits or outages.
 const version=force?Date.now():Math.floor(Date.now()/60000);
 let bytes, fromCache=false;
 try{
  if(local)bytes=await fetchBytes('usage.bin');
  else{
   try{bytes=await fetchBytes(contents+'&v='+version, true)}
   catch{
    fromCache=true;
    bytes=await fetchBytes(mirror+'?v='+version);
   }
  }
 }catch{throw Error('暫時無法下載加密統計，請檢查連線後重試。')}
 if(bytes.length<44||bytes.length>32*1024*1024||!header.every((v,i)=>bytes[i]===v))throw Error('快照格式有誤，請稍後再試。');
 const n=header.length;
 let plain;
 try{
  plain=new Uint8Array(await crypto.subtle.decrypt(
   {name:'AES-GCM',iv:bytes.slice(n,n+12),additionalData:header}, k, bytes.subarray(n+12)));
 }catch{throw Error('無法解鎖。請核對金鑰，或重新掃描配對碼。')}
 const length=new DataView(plain.buffer).getUint32(0);
 if(length<1||length>plain.length-4)throw Error('無法讀取快照。');
 const stream=new Blob([plain.subarray(4,4+length)]).stream().pipeThrough(new DecompressionStream('gzip'));
 return {snapshot:await new Response(stream).json(),fromCache};
}

async function fetchBytes(url,api=false){
 if(api&&Date.now()<apiRetryAt)throw Error();
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
 try{
  const headers=api?{Accept:'application/vnd.github.raw+json'}:{};
  const response=await fetch(url,{headers,signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
  if(api){
   const exhausted=response.headers.get('x-ratelimit-remaining')==='0';
   if(exhausted||response.status===403||response.status===429){
    const reset=exhausted?Number(response.headers.get('x-ratelimit-reset'))*1000:0;
    const seconds=Number(response.headers.get('retry-after'));
    const now=Date.now();
    apiRetryAt=Math.max(reset>now?reset:now+60000,seconds>0?now+seconds*1000:0);
   }
  }
  if(!response.ok)throw Error();
  return new Uint8Array(await response.arrayBuffer());
 }finally{clearTimeout(timer)}
}

function applySnapshot({snapshot,fromCache}){
 const older=data&&snapshot.updated<data.updated;
 if(!data||snapshot.updated>data.updated)setData(snapshot);
 checkedAt=Date.now();
 cached=fromCache||Boolean(older);
 offline=false;
}

function poll(){
 clearTimeout(nextScan);
 // Leave time for the scan at :00 and encrypted upload starting at :05.
 const delay=60000-((Date.now()+30000)%60000);
 if(accessKey&&!locked&&!document.hidden)nextScan=setTimeout(()=>{if(!document.hidden)sync()},delay);
}

async function unlock(k,remember){
 if(busy||locked)return;
 busy=true;
 $('problem').textContent='';
 $('unlockGo').disabled=true;
 $('unlockGo').textContent='正在解鎖…';
 try{
  applySnapshot(await download(k,true));
  accessKey=k;
  $('secret').value='';
  $('gate').hidden=true;
  $('dashboard').hidden=false;
  render();
  if(remember){
   try{await savedKey('save',k)}catch{tip('未能記住金鑰，下次請重新解鎖。')}
  }
  poll();
 }catch(e){
  $('problem').textContent=e.message;
 }finally{
  busy=false;
  $('unlockGo').disabled=false;
  $('unlockGo').textContent='解鎖';
 }
}

async function sync(force=false){
 if(busy||!accessKey||locked)return;
 busy=true;
 $('sync').classList.add('rotate');
 try{
  const result=await download(accessKey,force);
  if(locked)return;
  applySnapshot(result);
  if(force)tip('查詢 '+stamp(checkedAt).slice(11)+' · 統計截至 '+stamp(data.updated).slice(5)+'（香港時間）');
 }catch(e){offline=true;if(force)tip(e.message)}
 finally{
  busy=false;
  $('sync').classList.remove('rotate');
  if($('prefs').open)updateInfo();
  if(!locked){render();poll()}
 }
}

async function lock(){
 locked=true;
 accessKey=null;
 clearTimeout(nextScan);
 $('dashboard').hidden=true;
 $('prefs').close();
 $('pick').close();
 try{await savedKey('remove')}
 catch{
  $('gate').hidden=false;
  $('problem').textContent='無法確認已移除金鑰。請清除此網站的瀏覽器資料。';
  $('unlockGo').disabled=true;
  return;
 }
 location.replace(location.pathname);
}

$('art').innerHTML=$('waves').innerHTML.replaceAll('wave','gatewave');
$('clear').onclick=$('lock').onclick=lock;
$('sync').onclick=()=>sync(true);
window.addEventListener('online',()=>sync());
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&accessKey){
  const lastPoll=Math.floor((Date.now()-30000)/60000)*60000+30000;
  if(offline||checkedAt<lastPoll)sync();
  else poll();
 }
});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
$('unlock').onsubmit=async e=>{
 e.preventDefault();
 try{await unlock(await readKey($('secret').value.trim()),$('remember').checked)}
 catch(err){$('problem').textContent=err.message}
};

(async()=>{
 const fragment=location.hash;
 if(fragment)history.replaceState(null,'',location.pathname);
 if(window.top!==window.self||(!local&&location.origin!=='https://himeworkshop.github.io')||
   !window.crypto?.subtle||!window.DecompressionStream){
  $('unlockGo').disabled=true;
  $('secret').disabled=true;
  $('problem').textContent='請直接以新版 Safari、Chrome 或 Edge 開啟正式的 HTTPS 網址。';
  return;
 }
 if(/^#k=[A-Za-z0-9_-]{43}$/.test(fragment)){
  $('secret').value=fragment.slice(3);
  $('unlockGo').focus();
  return;
 }
 try{
  const stored=await savedKey('read');
  if(stored&&!$('secret').value)await unlock(stored,false);
 }catch{$('remember').disabled=true}
})();
