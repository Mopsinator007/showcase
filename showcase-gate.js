// Showcase password: while the site is a private preview, each page asks for the password once per browser.
// Only a fingerprint of the password is stored here (HASH), not the password itself.
// To change it: open the site, press F12, type siteHash('your new password') in the Console, and paste
// the result into HASH below.
// When the site goes live: delete this file and the line that loads it in index.html, apply.html,
// imprint.html and privacy.html.
// This keeps casual visitors out. It isn't real protection: the page files themselves stay public.
(()=>{
const HASH='132b4c285907c0',KEY='site-showcase';
const hash=s=>{let a=0xdeadbeef,b=0x41c6ce57;
 for(let i=0,c;i<s.length;i++){c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}
 a=Math.imul(a^(a>>>16),2246822507)^Math.imul(b^(b>>>13),3266489909);
 b=Math.imul(b^(b>>>16),2246822507)^Math.imul(a^(a>>>13),3266489909);
 return(4294967296*(2097151&b)+(a>>>0)).toString(16)};
window.siteHash=hash;

// inside the main page's on-site window, or already unlocked in this browser: no password needed
let open=false;try{open=window.self!==window.top&&window.top.location.origin===location.origin}catch(e){} // another site's frame throws
try{open=open||localStorage.getItem(KEY)===HASH}catch(e){}
if(open){window.siteGate=Promise.resolve();return}
let done;window.siteGate=new Promise(r=>done=r); // the main page's start animation waits for this
const root=document.documentElement;root.classList.add('sg-on');
// search engines: don't list the preview
document.head.append(Object.assign(document.createElement('meta'),{name:'robots',content:'noindex'}));

const st=document.createElement('style');
st.textContent=`
html.sg-on{overflow:hidden}
html.sg-on body>:not(.sg){visibility:hidden!important}
.sg{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;padding:24px;overflow:auto;background:var(--bg,#111110);color:var(--ink,#ecebe8);font:400 16px/1.6 var(--ff,system-ui,sans-serif);-webkit-font-smoothing:antialiased;transition:opacity .3s,visibility .3s}
.sg.out{opacity:0;visibility:hidden}
.sg p{margin:0}
.sg-c{display:grid;gap:12px;width:min(400px,100%);margin:0;padding:32px;border-radius:16px;border:1px solid var(--ln,rgba(236,235,232,.08));background:var(--card,#181817)}
.sg.bad .sg-c{animation:sg-no .3s}
@keyframes sg-no{20%,60%{translate:-6px 0}40%,80%{translate:6px 0}}
.sg .sg-e{font-size:14px;color:var(--mu,#a9a6a0)}
.sg .sg-t{font-size:32px;font-weight:500;font-stretch:112%;line-height:1.05;letter-spacing:-.02em}
.sg .sg-p{margin-bottom:8px;font-size:15px;color:var(--mu,#a9a6a0)}
.sg-i{width:100%;height:48px;padding:0 16px;border-radius:10px;border:1px solid var(--ln2,rgba(236,235,232,.14));background:var(--deep,#0c0c0b);color:var(--ink,#ecebe8);font:16px var(--ff,system-ui,sans-serif);transition:border-color .16s,box-shadow .16s}
.sg-i::placeholder{color:var(--mu2,#85827c)}
.sg-i:focus{outline:0;border-color:var(--co2,#6fcf97);box-shadow:0 0 0 3px color-mix(in srgb,var(--co2,#6fcf97) 18%,transparent)}
.sg.bad .sg-i{border-color:var(--bad,#e5484d)}
.sg .sg-x{font-size:14px;color:var(--bad,#e5484d)}
.sg-x:empty{display:none}
.sg-b{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:48px;margin-top:4px;border-radius:10px;border:1px solid var(--co,#1f6b45);background:var(--co,#1f6b45);color:#fff;font:500 15px/1 var(--ff,system-ui,sans-serif);cursor:pointer;box-shadow:inset 0 1px 0 rgba(255,255,255,.14);transition:background-color .16s,border-color .16s}
.sg-b:hover{background:var(--coh,#24794f);border-color:var(--coh,#24794f)}
.sg-b:focus-visible{outline:2px solid var(--co2,#6fcf97);outline-offset:3px}
.sg-b svg{width:16px;height:16px;transition:transform .16s}
.sg-b:hover svg{transform:translateX(2px)}
.sg .sg-m{font-size:13px;color:var(--mu2,#85827c)}
.sg-m a{color:var(--mu,#a9a6a0)}
@media (prefers-reduced-motion:reduce){.sg,.sg *{animation:none!important;transition:none!important}}`;
document.head.append(st);

const mount=()=>{const g=document.createElement('div');g.className='sg';
 g.setAttribute('role','dialog');g.setAttribute('aria-modal','true');g.setAttribute('aria-labelledby','sg-t');
 g.innerHTML=`<form class="sg-c" novalidate><p class="sg-e">Showcase</p><p class="sg-t" id="sg-t">..... Coaching</p>
 <p class="sg-p">This site is a private preview. Enter the password to see it.</p>
 <input class="sg-i" type="password" autocomplete="current-password" placeholder="Password" aria-label="Password">
 <p class="sg-x" aria-live="polite"></p>
 <button class="sg-b" type="submit">View site<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg></button></form>
 <p class="sg-m">Made by <a href="https://itsmadebymo.com" target="_blank" rel="noopener">Mo</a></p>`;
 document.body.append(g);
 const f=g.querySelector('form'),i=g.querySelector('input'),x=g.querySelector('.sg-x');
 i.focus({preventScroll:true});
 i.addEventListener('input',()=>{x.textContent='';g.classList.remove('bad')});
 f.onsubmit=e=>{e.preventDefault();
  if(hash(i.value)!==HASH){x.textContent=i.value?'That password isn’t right.':'Enter the password.';
   g.classList.remove('bad');void g.offsetWidth;g.classList.add('bad');i.focus();i.select();return}
  try{localStorage.setItem(KEY,HASH)}catch(e){}
  root.classList.remove('sg-on');g.classList.add('out');setTimeout(()=>g.remove(),350);done()}};
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',mount):mount();
})();
