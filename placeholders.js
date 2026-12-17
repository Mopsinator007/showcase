// Every "....." in the page text becomes a small loading bar, so unfilled spots are easy to spot.
(()=>{
const css=document.createElement('style');
css.textContent='.ph{display:inline-block;width:3.2em;height:.62em;border-radius:4px;vertical-align:-.06em;background:linear-gradient(90deg,rgba(236,235,232,.1) 25%,rgba(236,235,232,.28) 50%,rgba(236,235,232,.1) 75%) 0 0/200% 100%;animation:ph 1.4s linear infinite}#soc span{white-space:nowrap}@keyframes ph{to{background-position:-200% 0}}@media(prefers-reduced-motion:reduce){.ph{animation:none}}';
document.head.append(css);
const SKIP=/^(SCRIPT|STYLE|TEXTAREA|INPUT|TITLE|NOSCRIPT)$/;
const fix=n=>{
 if(n.nodeType===3){if(!n.data.includes('.....')||SKIP.test(n.parentNode.nodeName)||n.parentNode.classList?.contains('ph'))return;
  const f=document.createDocumentFragment();n.data.split('.....').forEach((t,i)=>{if(i){const s=document.createElement('span');s.className='ph';s.setAttribute('role','img');s.setAttribute('aria-label','not filled in yet');f.append(s)}if(t)f.append(t)});const d=getComputedStyle(n.parentNode).display;n.replaceWith(/flex|grid/.test(d)?(()=>{const w=document.createElement('span');w.append(f);return w})():f)}
 else if(n.nodeType===1&&!SKIP.test(n.nodeName)){[...n.childNodes].forEach(fix)}};
const run=()=>{fix(document.body);new MutationObserver(m=>m.forEach(r=>r.addedNodes.forEach(fix))).observe(document.body,{childList:true,subtree:true})};
document.readyState==='loading'?addEventListener('DOMContentLoaded',run):run();
})();
