// Showcase password: while the site is a private preview, each page asks for the password once per browser.
// Only a fingerprint of the password is stored here (HASH), not the password itself.
// To change it: open the site, press F12, type scarHash('your new password') in the Console, and paste
// the result into HASH below.
// When the site goes live: delete this file and the line that loads it in index.html, apply.html,
// imprint.html and privacy.html.
// This keeps casual visitors out. It isn't real protection: the page files themselves stay public.
(()=>{
const HASH='71a5bdd6866e2',KEY='scar-showcase';
const hash=s=>{let a=0xdeadbeef,b=0x41c6ce57;
 for(let i=0,c;i<s.length;i++){c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}
 a=Math.imul(a^(a>>>16),2246822507)^Math.imul(b^(b>>>13),3266489909);
 b=Math.imul(b^(b>>>16),2246822507)^Math.imul(a^(a>>>13),3266489909);
 return(4294967296*(2097151&b)+(a>>>0)).toString(16)};
window.scarHash=hash;

// inside the main page's on-site window, or already unlocked in this browser: no password needed
let open=window.self!==window.top;try{open=open||localStorage.getItem(KEY)===HASH}catch(e){}
if(open){window.scarGate=Promise.resolve();return}
let done;window.scarGate=new Promise(r=>done=r); // the main page's intro waits for this
const root=document.documentElement;root.classList.add('sg-on');
// search engines: don't list the preview
document.head.append(Object.assign(document.createElement('meta'),{name:'robots',content:'noindex'}));

const st=document.createElement('style');
st.textContent=`
html.sg-on{overflow:hidden}
html.sg-on body>:not(.sg){visibility:hidden!important}
.sg{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;padding:24px;overflow:auto;background:radial-gradient(42% 46% at 50% 42%,rgba(var(--c1,178,34,54),.2),transparent 70%),var(--bg,#09090b);color:var(--ink,#f4f3f7);font:400 16px/1.6 var(--ff,system-ui,sans-serif);-webkit-font-smoothing:antialiased;transition:opacity .6s,visibility .6s}
.sg.out{opacity:0;visibility:hidden}
.sg p{margin:0}
.sg-c{display:grid;gap:14px;width:min(400px,100%);margin:0;padding:34px 30px 30px;border-radius:24px;border:1px solid var(--ln,rgba(255,255,255,.08));background:var(--card,#111114);box-shadow:0 40px 140px -40px rgba(var(--c1,178,34,54),.5)}
.sg.bad .sg-c{animation:sg-no .4s}
@keyframes sg-no{20%,60%{translate:-7px 0}40%,80%{translate:7px 0}}
.sg .sg-e{display:flex;align-items:center;gap:12px;font-size:12px;font-weight:600;letter-spacing:.18em;text-transform:uppercase;color:var(--mu,#97949f)}
.sg-e::before{content:"";width:26px;height:1px;background:var(--co2,#d04a5a);filter:drop-shadow(0 0 4px rgba(var(--c3,226,94,108),.85))}
.sg .sg-t{margin-top:4px;font-size:34px;font-weight:750;font-stretch:112%;line-height:1.05;letter-spacing:-.02em;text-shadow:0 0 14px rgba(var(--c3,226,94,108),.22),0 0 42px rgba(var(--c1,178,34,54),.28)}
.sg .sg-p{margin-bottom:6px;font-size:15.5px;color:var(--mu,#97949f)}
.sg-i{width:100%;height:50px;padding:0 16px;border-radius:12px;border:1px solid var(--ln2,rgba(255,255,255,.14));background:var(--bg,#09090b);color:var(--ink,#f4f3f7);font:16px var(--ff,system-ui,sans-serif);transition:border-color .2s,box-shadow .25s}
.sg-i::placeholder{color:var(--mu2,#6b6973)}
.sg-i:focus{outline:0;border-color:var(--co2,#d04a5a);box-shadow:0 0 0 3px rgba(var(--c1,178,34,54),.14),0 0 26px -6px rgba(var(--c1,178,34,54),.6)}
.sg.bad .sg-i{border-color:#f87171}
.sg .sg-x{font-size:14px;color:#f87171}
.sg-x:empty{display:none}
.sg-b{display:inline-flex;align-items:center;justify-content:center;gap:10px;height:50px;margin-top:4px;border-radius:999px;border:1px solid var(--co,#8c1d2f);background:var(--co,#8c1d2f);color:#fff;font:600 15.5px/1 var(--ff,system-ui,sans-serif);cursor:pointer;box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 10px 36px -10px rgba(var(--c1,178,34,54),.85),0 0 70px -12px rgba(var(--c2,208,74,90),.6);transition:background .25s,border-color .25s}
.sg-b:hover{background:var(--coh,#a3263a);border-color:var(--coh,#a3263a)}
.sg-b:focus-visible{outline:2px solid var(--co2,#d04a5a);outline-offset:3px}
.sg-b svg{width:16px;height:16px;transition:transform .35s}
.sg-b:hover svg{transform:translateX(3px)}
.sg .sg-m{font-size:13.5px;color:var(--mu2,#6b6973)}
.sg-m a{color:var(--co2,#d04a5a);font-weight:650;text-decoration:none;text-shadow:0 0 10px rgba(var(--c3,226,94,108),.55),0 0 26px rgba(var(--c1,178,34,54),.6)}
@media (prefers-reduced-motion:reduce){.sg,.sg *{animation:none!important;transition:none!important}}`;
document.head.append(st);

const mount=()=>{const g=document.createElement('div');g.className='sg';
 g.setAttribute('role','dialog');g.setAttribute('aria-modal','true');g.setAttribute('aria-labelledby','sg-t');
 g.innerHTML=`<form class="sg-c" novalidate><p class="sg-e">Showcase</p><p class="sg-t" id="sg-t">Scar Coaching</p>
 <p class="sg-p">This site is a private preview. Enter the password to see it.</p>
 <input class="sg-i" type="password" autocomplete="current-password" placeholder="Password" aria-label="Password">
 <p class="sg-x" aria-live="polite"></p>
 <button class="sg-b" type="submit">View site<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg></button></form>
 <p class="sg-m">Made by <a href="https://itsmadebymo.com" target="_blank" rel="noopener">Mo</a></p>`;
 document.body.append(g);
 const f=g.querySelector('form'),i=g.querySelector('input'),x=g.querySelector('.sg-x');
 i.focus({preventScroll:true});
 i.addEventListener('input',()=>{x.textContent='';g.classList.remove('bad')});
 f.onsubmit=e=>{e.preventDefault();
  if(hash(i.value)!==HASH){x.textContent=i.value?'That password isn’t right.':'Enter the password.';
   g.classList.remove('bad');void g.offsetWidth;g.classList.add('bad');i.focus();i.select();return}
  try{localStorage.setItem(KEY,HASH)}catch(e){}
  root.classList.remove('sg-on');g.classList.add('out');setTimeout(()=>g.remove(),650);done()}};
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',mount):mount();
})();
