// Controllo visivo su telefono (versione demo): per ogni schermata e larghezza cerca
// elementi fuori schermo, testi tagliati, tasti troppo piccoli e salva le schermate.
// python3 -m http.server 8765  poi  node tests/audit-mobile.js [larghezze, es. 360,390]
const { chromium } = require(process.env.PW_PATH||'playwright');
const fs=require('fs');const O=__dirname+'/shots/audit';fs.mkdirSync(O,{recursive:true});
const U=(process.env.APP_URL||'http://localhost:8765/index.html')+'?demo';
const WIDTHS=(process.argv[2]||'360,390,430').split(',').map(Number);
const SCREENS=[
 ['coach-oggi',[['tab',{v:'oggi'}]]],['coach-clienti',[['tab',{v:'clienti'}]]],['coach-agenda',[['tab',{v:'agenda'}]]],
 ['coach-numeri',[['tab',{v:'numeri'}]]],['coach-profilo',[['tab',{v:'altro'}]]],
 ['dossier-profilo',[['openClient',{id:'c1'}]]],['dossier-servizi',[['openClient',{id:'c1'}],['ctab',{v:'percorso'}]]],
 ['dossier-scheda',[['openClient',{id:'c1'}],['ctab',{v:'scheda'}]]],['dossier-allenamenti',[['openTrain',{id:'c1'}]]],
 ['coach-allena',[['coachWk',{id:'c1',v:'A'}],['@done']]],
 ['cliente-home',[['viewAs',{id:'c1'}]]],['cliente-allena',[['viewAs',{id:'c1'}],['ctabMain',{v:'allena'}]]],
 ['cliente-progressi',[['viewAs',{id:'c1'}],['ctabMain',{v:'progressi'}]]],['cliente-percorso',[['viewAs',{id:'c1'}],['ctabMain',{v:'percorso'}]]],
 ['cliente-profilo',[['viewAs',{id:'c1'}],['ctabMain',{v:'altro'}]]],['cliente-workout',[['viewAs',{id:'c1'}],['startWk',{v:'A'}],['@done']]],
];
(async()=>{
 const b=await chromium.launch();const report=[];
 for(const W of WIDTHS){
  const ctx=await b.newContext({viewport:{width:W,height:W<380?740:844},deviceScaleFactor:2,reducedMotion:'reduce',isMobile:true,hasTouch:true});
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  for(const [name,steps] of SCREENS){
   await p.goto(U);await p.evaluate(()=>{localStorage.clear();sessionStorage.setItem('aelis-splash4','1');});await p.goto(U);await p.waitForTimeout(500);
   for(const [a,d] of steps){
    if(a==='@done'){await p.click('[data-act="setDone"][data-i="0"][data-j="0"]');await p.waitForTimeout(200);continue;}
    await p.evaluate(([a,d])=>{const x=document.createElement('button');x.dataset.act=a;Object.assign(x.dataset,d||{});document.body.appendChild(x);x.click();x.remove();},[a,d]);await p.waitForTimeout(250);
   }
   await p.evaluate(()=>{const t=document.querySelector('.toast');if(t)t.remove();});
   const r=await p.evaluate(()=>{const vw=innerWidth;const out=[];const lab=e=>(e.className&&typeof e.className==='string'?'.'+e.className.trim().split(/\s+/).slice(0,2).join('.'):e.tagName.toLowerCase())+' «'+(e.innerText||e.getAttribute('aria-label')||'').trim().slice(0,40).replace(/\s+/g,' ')+'»';
    const inScroll=e=>{for(let x=e.parentElement;x;x=x.parentElement){const s=getComputedStyle(x);if(/(auto|scroll)/.test(s.overflowX))return true;}return false;};
    const vis=e=>{const s=getComputedStyle(e);return s.visibility!=='hidden'&&s.display!=='none'&&e.getClientRects().length;};
    const res={docOverflow:document.documentElement.scrollWidth-vw,offscreen:[],clipped:[],small:[]};
    document.querySelectorAll('.app *').forEach(e=>{if(!vis(e)||inScroll(e))return;const rc=e.getBoundingClientRect();if(rc.width<1)return;
     if(rc.right>vw+1||rc.left<-1){if(!e.parentElement||e.parentElement.getBoundingClientRect().right<=vw+1)res.offscreen.push(lab(e)+' '+Math.round(rc.left)+'→'+Math.round(rc.right));}
     const s=getComputedStyle(e);
     if(e.children.length===0&&e.innerText&&e.scrollWidth>e.clientWidth+2&&s.textOverflow!=='ellipsis'&&e.clientWidth>0&&s.display!=='inline')res.clipped.push(lab(e)+' '+e.scrollWidth+'>'+e.clientWidth);
     if((e.tagName==='BUTTON'||e.tagName==='A'||e.tagName==='INPUT'||e.tagName==='SELECT')&&(rc.height<36||rc.width<32)&&rc.height>0)res.small.push(lab(e)+' '+Math.round(rc.width)+'×'+Math.round(rc.height));});
    res.offscreen=[...new Set(res.offscreen)].slice(0,12);res.clipped=[...new Set(res.clipped)].slice(0,12);res.small=[...new Set(res.small)].slice(0,15);return res;});
   report.push({W,name,...r});
   if(W===WIDTHS[0]||W===390)await p.screenshot({path:O+'/'+W+'-'+name+'.png',fullPage:true});
  }
  if(errs.length)report.push({W,name:'ERRORI JS',errs});
  await ctx.close();
 }
 await b.close();
 fs.writeFileSync(O+'/report.json',JSON.stringify(report,null,1));
 for(const x of report){const bad=x.docOverflow>0||(x.offscreen&&x.offscreen.length)||(x.clipped&&x.clipped.length)||x.errs;
  console.log((bad?'!! ':'ok ')+x.W+' '+x.name+(x.docOverflow>0?' ORIZZ+'+x.docOverflow:'')+(x.offscreen&&x.offscreen.length?'\n   fuori: '+x.offscreen.join(' | '):'')+(x.clipped&&x.clipped.length?'\n   tagliati: '+x.clipped.join(' | '):'')+(x.small&&x.small.length?'\n   piccoli: '+x.small.join(' | '):'')+(x.errs?' '+x.errs.join('|'):''));}
})().catch(e=>{console.error(e);process.exit(1);});
