// API comes from ../config.js. If it is a custom domain, allow it in connect-src in index.html.
const $=s=>document.querySelector(s);
const el=(t,a={},...k)=>{const e=document.createElement(t);for(const[n,v]of Object.entries(a)){if(n==='class')e.className=v;else if(n==='text')e.textContent=v;else if(n.startsWith('on'))e.addEventListener(n.slice(2),v);else if(v!==false&&v!=null)e.setAttribute(n,v===true?'':v)}k.flat().forEach(c=>c!=null&&e.append(c));return e};
let TOKEN=sessionStorage.getItem('t')||'',DATA=[],FULL={},TRUNC=false,FILTER={type:'all',status:'all'},SORT={k:'createdAt',d:-1},OPEN=null;
const COLS=[['createdAt','Received'],['type','Type'],['name','Name'],['email','Email'],['handle','Instagram / Discord'],['goal','Goal'],['order','Order'],['flags','Flags'],['status','Status'],['msg','Message'],['file','File']];
const toast=t=>{const x=$('#toast');x.textContent=t;x.classList.add('on');clearTimeout(x._t);x._t=setTimeout(()=>x.classList.remove('on'),1800)};

async function api(path,opt={}){
 const r=await fetch(API+path,{...opt,headers:{...(opt.body&&!(opt.body instanceof FormData)?{'content-type':'application/json'}:{}),authorization:'Bearer '+TOKEN,...opt.headers}});
 if(r.status===401&&path!=='/api/login'){signOut();throw new Error('Signed out')}
 return r;
}
function signOut(){TOKEN='';sessionStorage.removeItem('t');$('#app').hidden=true;$('#login').hidden=false;$('#pw').value='';$('#pw').focus()}
$('#out').onclick=signOut;
$('#lf').onsubmit=async e=>{e.preventDefault();$('#lerr').textContent='';
 try{const r=await fetch(API+'/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({password:$('#pw').value})});const d=await r.json();
  if(!r.ok){$('#lerr').textContent=d.error||'Something went wrong';return}
  TOKEN=d.token;sessionStorage.setItem('t',TOKEN);start()}catch{$('#lerr').textContent='Could not reach the server'}};

async function load(){const r=await api('/api/requests');if(!r.ok)return;const d=await r.json();DATA=d.items;TRUNC=d.truncated;render()}
$('#rf').onclick=()=>{FULL={};load().then(()=>toast('Updated'))};
function start(){$('#login').hidden=true;$('#app').hidden=false;load()}

// ---- helpers ----
const T={claim:'Discount claim',inquiry:'Inquiry'},S={new:'New',contacted:'Contacted',done:'Done'};
const hay=r=>[T[r.type],S[r.status],r.name,r.email,r.handle,r.contact,r.goal,r.order,r.msg,r.student?'student':'',r.usedCode?'code':''].join(' ').toLowerCase();
const rel=t=>{const s=(t-Date.now())/1000,f=new Intl.RelativeTimeFormat('en',{numeric:'auto'});for(const[u,n]of[['day',86400],['hour',3600],['minute',60]])if(Math.abs(s)>=n)return f.format(Math.round(s/n),u);return 'just now'};
const igOk=h=>/^@?[A-Za-z0-9._]{1,30}$/.test(h);
const copy=async(t,label)=>{try{await navigator.clipboard.writeText(t);toast(label+' copied')}catch{toast('Copy failed')}};
const val=(r,k)=>k==='flags'?(r.student?1:0)+(r.usedCode?2:0):k==='file'?(r.file?1:0):(r[k]??'');

function view(){
 const toks=$('#q').value.toLowerCase().split(/\s+/).filter(Boolean);
 let rows=DATA.filter(r=>(FILTER.type==='all'||r.type===FILTER.type)&&(FILTER.status==='all'||r.status===FILTER.status)&&toks.every(t=>hay(r).includes(t)));
 rows.sort((a,b)=>{const x=val(a,SORT.k),y=val(b,SORT.k);return(typeof x==='number'&&typeof y==='number'?x-y:String(x).localeCompare(String(y),undefined,{numeric:true,sensitivity:'base'}))*SORT.d});
 return rows;
}

function render(){
 // filter chips with counts
 const c=(f)=>DATA.filter(f).length;
 const chips=[['type','all','All',DATA.length],['type','inquiry','Inquiries',c(r=>r.type==='inquiry')],['type','claim','Discount claims',c(r=>r.type==='claim')],['status','new','New',c(r=>r.status==='new')]];
 $('#chips').replaceChildren(...chips.map(([k,v,l,n])=>el('button',{class:'chip'+((k==='type'&&FILTER.type===v&&(v!=='all'||true))||(k==='status'&&FILTER.status===v)?' on':''),type:'button',onclick:()=>{if(k==='status')FILTER.status=FILTER.status===v?'all':v;else FILTER.type=v;render()}},l,el('b',{text:n}))));
 // fix: "All" is on only when neither a type nor a status filter is active
 const all=$('#chips').children[0];all.classList.toggle('on',FILTER.type==='all'&&FILTER.status==='all');
 document.title=(c(r=>r.status==='new')?`(${c(r=>r.status==='new')}) `:'')+'Requests';
 // header
 $('#head').replaceChildren(...COLS.map(([k,l])=>el('th',{text:l,'aria-sort':SORT.k===k?(SORT.d>0?'ascending':'descending'):null,onclick:()=>{SORT=SORT.k===k?{k,d:-SORT.d}:{k,d:k==='createdAt'?-1:1};render()}})));
 const rows=view(),body=$('#rows');body.replaceChildren();
 for(const r of rows){
  const tr=el('tr',{class:'row '+r.status+(OPEN===r.id?' open':''),onclick:e=>{if(e.target.closest('a,button,select'))return;OPEN=OPEN===r.id?null:r.id;render();if(OPEN)open(r)}},
   el('td',{class:'when',title:new Date(r.createdAt).toLocaleString(),text:rel(r.createdAt)}),
   el('td',{},el('span',{class:'tag '+r.type,text:T[r.type]})),
   el('td',{class:'nm',text:r.name||'–'}),
   el('td',{class:'mail'},r.email?el('a',{href:'mailto:'+r.email,text:r.email}):'–'),
   el('td',{},r.handle?el('span',{class:'h'},igOk(r.handle)?el('a',{href:'https://www.instagram.com/'+r.handle.replace(/^@/,'')+'/',target:'_blank',rel:'noopener noreferrer',text:r.handle}):el('span',{text:r.handle}),el('button',{class:'mini',type:'button',text:'Copy',onclick:()=>copy(r.handle,'Handle')})):'–'),
   el('td',{text:r.goal||'–'}),
   el('td',{text:r.order?'#'+r.order:'–'}),
   el('td',{},el('span',{class:'flags'},r.student?el('span',{class:'tag',text:'Student'}):null,r.type==='inquiry'&&r.usedCode?el('span',{class:'tag claim',text:'Code'}):null)),
   el('td',{},statusSel(r)),
   el('td',{},el('div',{class:'msg',text:r.msg||'–'})),
   el('td',{text:r.file?'Yes':'–'}));
  body.append(tr);
  if(OPEN===r.id)body.append(detail(r));
 }
 const none=!rows.length;$('#empty').hidden=!none;$('table').hidden=none;
 $('#empty').textContent=DATA.length?'No requests match.':'No requests yet. They show up here as soon as someone sends the form.';
 $('#foot').textContent=DATA.length?`${rows.length} of ${DATA.length} shown`+(TRUNC?' (newest only; older requests are still stored)':''):'';
}

function statusSel(r){const s=el('select',{class:'st','data-v':r.status,'aria-label':'Status',onchange:async()=>{const v=s.value;const old=r.status;r.status=v;s.dataset.v=v;
  const x=await api('/api/requests/'+r.id,{method:'PATCH',body:JSON.stringify({status:v})});if(!x.ok){r.status=old;toast('Could not save');render()}else render()}},
  ...Object.entries(S).map(([v,l])=>el('option',{value:v,text:l,selected:v===r.status})));return s}

async function open(r){if(FULL[r.id])return;const x=await api('/api/requests/'+r.id);if(x.ok){FULL[r.id]=await x.json();if(OPEN===r.id)render()}}

function detail(s){
 const r=FULL[s.id];
 if(!r)return el('tr',{class:'det'},el('td',{colspan:COLS.length,text:'Loading …'}));
 const note=el('textarea',{rows:3,placeholder:'Private note (only you see this)','aria-label':'Note',text:r.note||''});
 let t;note.oninput=()=>{clearTimeout(t);t=setTimeout(async()=>{r.note=note.value;s.note=!!note.value;const x=await api('/api/requests/'+r.id,{method:'PATCH',body:JSON.stringify({note:note.value})});toast(x.ok?'Note saved':'Could not save')},700)};
 const dl=el('dl');const add=(k,v)=>v&&dl.append(el('dt',{text:k}),el('dd',{text:v}));
 add('Received',new Date(r.createdAt).toLocaleString());add('Contact given',r.contact&&r.contact!==r.email&&r.contact!==r.handle?r.contact:'');
 if(r.type==='claim'){add('Shop',r.shop);add('Code',r.code);add('Discount',r.discount)}
 const shot=el('div');
 if(r.file){shot.append(el('h3',{text:'Order screenshot'}));const b=el('button',{class:'btn',type:'button',text:'Load '+(r.file.type==='application/pdf'?'PDF':'image')+' ('+Math.max(1,Math.round(r.file.size/1024))+' KB)',onclick:async()=>{
  b.disabled=true;const x=await api('/api/file/'+r.id);if(!x.ok){b.disabled=false;toast('Could not load');return}
  const u=URL.createObjectURL(await x.blob());
  if(r.file.type==='application/pdf'){window.open(u,'_blank','noopener');b.disabled=false;b.textContent='Open PDF again'}else b.replaceWith(el('img',{src:u,alt:'Order screenshot'}))}});shot.append(b)}
 const acts=el('div',{class:'acts'},
  r.email?el('a',{class:'btn pri',href:'mailto:'+r.email+'?subject='+encodeURIComponent('Your coaching inquiry'),text:'Reply by email'}):null,
  r.handle?el('button',{class:'btn',type:'button',text:'Copy handle',onclick:()=>copy(r.handle,'Handle')}):null,
  r.email?el('button',{class:'btn',type:'button',text:'Copy email',onclick:()=>copy(r.email,'Email')}):null,
  el('button',{class:'btn bad',type:'button',text:'Delete',onclick:async()=>{if(!confirm('Delete this request'+(r.file?' and its screenshot':'')+' for good? This cannot be undone.'))return;
   const x=await api('/api/requests/'+r.id,{method:'DELETE'});if(x.ok){DATA=DATA.filter(d=>d.id!==r.id);delete FULL[r.id];OPEN=null;render();toast('Deleted')}else toast('Could not delete')}}));
 return el('tr',{class:'det'},el('td',{colspan:COLS.length},el('div',{class:'g'},
  el('div',{},el('h3',{text:'Message'}),el('p',{class:'full',text:r.message||'(no message)'}),dl,acts),
  el('div',{},el('h3',{text:'Note'}),note,el('div',{style:'height:16px'}),shot))));
}

// ---- search, export, shortcuts ----
$('#q').oninput=render;
addEventListener('keydown',e=>{if(e.key==='/'&&!e.target.matches('input,textarea,select')){e.preventDefault();$('#q').focus()}else if(e.key==='Escape'&&e.target.id==='q'){e.target.value='';render();e.target.blur()}});
$('#csv').onclick=async()=>{
 const x=await api('/api/requests?full=1');if(!x.ok)return toast('Could not export');const ids=new Set(view().map(r=>r.id)),all=(await x.json()).items.filter(r=>ids.has(r.id));
 const cols=[['createdAt','Received'],['type','Type'],['name','Name'],['email','Email'],['handle','Instagram / Discord'],['contact','Contact given'],['goal','Goal'],['student','Student'],['usedCode','Used code'],['order','Order'],['status','Status'],['message','Message'],['note','Note']];
 // a leading = + - @ would run as a formula in Excel, so it gets an apostrophe in front
 const cell=v=>{v=String(v??'');if(/^[=+\-@\t\r]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'};
 const lines=[cols.map(c=>cell(c[1])).join(',')].concat(all.map(r=>cols.map(([k])=>cell(k==='createdAt'?new Date(r.createdAt).toISOString().replace('T',' ').slice(0,19):k==='type'?T[r.type]:k==='student'||k==='usedCode'?(r[k]?'yes':'no'):r[k])).join(',')));
 const a=el('a',{href:URL.createObjectURL(new Blob(['﻿'+lines.join('\r\n')],{type:'text/csv'})),download:'requests-'+new Date().toISOString().slice(0,10)+'.csv'});a.click();URL.revokeObjectURL(a.href);
};

if(TOKEN)start();else{$('#login').hidden=false;$('#pw').focus()}
