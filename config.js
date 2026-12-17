// Shared by the pages: where forms are sent, and how.
// API: the request list (worker/worker.js). The same Worker serves the site, so it is the site's own address.
// INBOX: optional email heads-up through FormSubmit.co (free, no account; the first one needs a confirmation click).
// Both empty: the forms tell people to send a DM instead.
const API=location.hostname.endsWith('.github.io')||location.hostname==='localhost'?'':location.origin; // same address as the site: the Worker serves both
const INBOX='';

// Sends a form: saved in the request list first (screenshot included); the email, if INBOX is set, is only a heads-up.
const sendMail=fields=>{const fd=new FormData();fd.append('_template','table');
 Object.entries(fields).forEach(([k,v])=>{if(v!=null&&v!=='')fd.append(k,v)});
 // give up after a while, so a hung send shows the error and the DM option instead of "Sending …" forever
 const post=(url,body,ms=20000)=>fetch(url,{method:'POST',headers:{Accept:'application/json'},body,signal:AbortSignal.timeout?.(ms)});
 const check=r=>r.json().catch(()=>({})).then(d=>{if(!r.ok||String(d.success??d.ok)!=='true')throw new Error(d.message||'HTTP '+r.status);return d});
 if(!API)return post('https://formsubmit.co/ajax/'+INBOX,fd).then(check);
 return post(API+'/api/submit',fd,90000).then(check).then(d=>{
  if(INBOX){const n=new FormData();n.append('_template','table');
   Object.entries(fields).forEach(([k,v])=>{if(k!=='attachment'&&v!=null&&v!=='')n.append(k,v)});post('https://formsubmit.co/ajax/'+INBOX,n).catch(()=>{})}
  return d})};
