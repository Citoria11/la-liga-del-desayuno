/* shelfx.js — the shelf window (Phase 53, Split Step 2's second cut).
   The bookcase, the reading table, the «Sigue donde ibas» rail and
   the catalog live here, deferred like authx.js but NOT precached:
   the worker's generic branch keeps the copy the first visit
   fetches, in the shell's own versioned cache, so a shell update
   sweeps it with its generation. index.html's renderShelf is the
   door: it delegates here, and degrades to the shelf's own retry
   state if this file is missing — never a dead shelf. Everything
   below reads the shell's globals (S, LIB, LIBARC, WINGS, CAMP,
   app, view) through the shared script scope, and reaches the
   shell's functions the lazy way, at event time. */
'use strict';
/* Phase 53: the bookcase's helpers — a book's kind (lore is the
   marked kind; everything else stands with the chronicles), its
   wing's name, and the volume numeral for a chronicle's spine. */
function bookKind(b){ return b && b.kind==='lore'? 'lore' : 'cronica'; }
function wingName(id){ const w=WINGS.find(x=>x.id===id); return w? (w.name[S.lang]||w.name.es||w.id) : ''; }
function roman(n){ if(!n||n<1) return ''; const T=[[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']]; let s=''; for(const [v,r] of T){ while(n>=v){ s+=r; n-=v; } } return s; }
function shelfDefaultPick(){
  if(!LIB.length) return null;
  const withPts=LIB.filter(b=>S.pts && S.pts[b.id]).sort((a,b)=>((S.pts||{})[b.id]||0)-((S.pts||{})[a.id]||0));
  return (withPts[0]||LIB[0]).id;
}
/* The book open on the reading table: S.shelfPick unset means
   "never chosen" (the house default stands open); a saved null
   means the reader folded it away by hand — the fold law keeps
   that choice. A pick naming a book the house no longer holds
   falls back to the default. */
function shelfPickNow(){
  let p=S.shelfPick;
  if(p===undefined) p=shelfDefaultPick();
  if(p && !findBook(p)) p=shelfDefaultPick();
  return p||null;
}
function spineHTML(b){
  const lore=bookKind(b)==='lore';
  const serial=isSerial(b);
  const n=Math.max((((b.chapters||{}).es)||[]).length, (((b.chapters||{}).en)||[]).length);
  const w=44+Math.min(18, n*2), h=178+Math.min(26, n*3);
  const pick=shelfPickNow();
  return '<button type="button" class="spine'+(lore?' lore':'')+(pick===b.id?' out':'')+'" data-spine="'+b.id+'" style="--sp:'+(b.spine||'#5d3a26')+';width:'+w+'px;height:'+h+'px" aria-expanded="'+(pick===b.id)+'" aria-label="'+esc(b.title[S.lang])+(lore? ' · '+esc(t().loreTag):'')+(serial? ' · '+esc(t().serialMark):'')+'">'
    +(serial? '<span class="srib" aria-hidden="true"></span>':'')
    +(lore? '<span class="seal" aria-hidden="true">✶</span>':'')
    +'<span class="spt">'+esc(b.title[S.lang])+'</span>'
    +(b.tomo? '<span class="sptom" aria-hidden="true">'+roman(b.tomo)+'</span>':'')
    +'</button>';
}
/* The book's detail, on the reading table: the old shelf card —
   cover, story-so-far, the doors — plus the lore line under a
   lore book's name, and the archive drawer of superseded
   editions under a current edition's doors. */
function bookDetailHTML(b){
  const segs=(b.segments[S.lang]||[]).length;
  const pos=listenPos(b.id);
  const lore=bookKind(b)==='lore';
  const pick=shelfPickNow();
  const arc=LIBARC.filter(x=>x.work===b.work);
  return '<article class="card bkdetail'+(pick===b.id?'':' tucked')+'" id="bkd-'+b.id+'">'
    +'<div class="coverwrap'+(coverOf(b)? '' : ' short')+'">'+(coverOf(b)? '<img class="cover" src="'+imgW(coverOf(b))+'" alt="" loading="lazy" decoding="async">' : '<div class="nocover">'+esc(b.title[S.lang])+'</div>')+'</div>'
    +'<div class="info"><h2>'+esc(b.title[S.lang])+'</h2><div class="sub">'+esc(b.subtitle[S.lang])+'</div>'
    +'<div class="meta">'+(b.tomo? esc(t().tomoWord)+' '+roman(b.tomo)+' · ':'')+(b.chapters[S.lang]||[]).length+' '+esc(t().chapters)+(segs? ' · ♪':'')+'</div>'
    +(isSerial(b)? '<p class="serialline"><span class="serialchip">'+esc(t().serialMark)+'</span><span>'+relChaps(b).length+' '+esc(t().ofText)+' '+(b.chapters[S.lang]||[]).length+' '+esc(t().chapters)+'</span></p>':'')
    +(lore? '<p class="loreline"><span class="seal" aria-hidden="true">✶</span>'+esc(t().loreLine)+'</p>':'')
    +shelfRecapHTML(b)
    +'<div class="actions"><button class="btn primary" data-act="read" data-id="'+b.id+'">'+esc(t().read)+'</button>'
    +(segs? '<button class="btn" data-act="listen" data-id="'+b.id+'">'+esc(t().listen)+'</button>':'')
    +(pos? '<button class="btn" data-act="resume" data-id="'+b.id+'">'+esc(t().continueListening)+'</button>':'')
    +'</div>'
    +(arc.length? '<details class="arc-exp"><summary>'+esc(t().arcTitle)+' · '+arc.length+'</summary>'
      +arc.map(a=>'<div class="arcitem"><span class="arct">'+esc(a.title[S.lang])+' — '+esc(t().arcPrev)+' '+a.edition+'</span>'
        +'<button class="btn" data-act="read" data-id="'+a.id+'">'+esc(t().read)+'</button>'
        +((a.segments[S.lang]||[]).length? '<button class="btn" data-act="listen" data-id="'+a.id+'">'+esc(t().listen)+'</button>':'')
        +'</div>').join('')+'</details>':'')
    +'</div></article>';
}
function shelfTap(id){
  const cur=shelfPickNow();
  S.shelfPick=(cur===id)? null : id;
  save();
  app.querySelectorAll('.spine').forEach(sp=>{ const on=sp.dataset.spine===S.shelfPick; sp.classList.toggle('out', on); sp.setAttribute('aria-expanded', on? 'true':'false'); });
  app.querySelectorAll('.bkdetail').forEach(d=>d.classList.toggle('tucked', d.id!=='bkd-'+S.shelfPick));
  if(S.shelfPick){ const d=document.getElementById('bkd-'+S.shelfPick); if(d) d.scrollIntoView({behavior: tavReduced()? 'auto':'smooth', block:'nearest'}); }
}
function shelfBarHTML(){
  const v=S.shelfView==='cat'? 'cat':'case';
  return '<div class="shelfbar"><div class="segview" role="group">'
    +'<button type="button" data-view="case"'+(v==='case'?' class="on"':'')+'>'+esc(t().viewCase)+'</button>'
    +'<button type="button" data-view="cat"'+(v==='cat'?' class="on"':'')+'>'+esc(t().viewCat)+'</button></div></div>';
}
/* Phase 53: «Sigue donde ibas» — the rail of unfinished books,
   most recently touched first (S.pts is stamped by reading and
   by listening alike). A tap rides continueReading, the one
   landing rule, so the book opens at its right chapter. */
function railHTML(){
  const open=LIB.map(b=>({b, pr:bookProgress(b)})).filter(x=>x.pr.pct>0 && x.pr.pct<100)
    .sort((a,b)=>(((S.pts||{})[b.b.id])||0)-(((S.pts||{})[a.b.id])||0));
  if(!open.length) return '';
  return '<div class="railwrap"><div class="railhead">'+esc(t().railTitle)+'</div><div class="rail">'
    +open.map(({b, pr})=>{
      const rp=readPos(b.id), lp=listenPos(b.id);
      let ch=rp||1;
      if(lp){ const q=(b.segments[S.lang]||[]).slice().sort((x,y)=> x.chapter-y.chapter || x.index-y.index); const sg=q[lp.seg]; if(sg) ch=Math.max(ch, sg.chapter); }
      const cov=coverOf(b);
      return '<button type="button" class="railitem" data-rail="'+b.id+'">'
        +(cov? '<img src="'+imgW(cov)+'" alt="" loading="lazy" decoding="async">' : '<span class="railmini" style="background:'+(b.spine||'#5d3a26')+'">'+esc(b.title[S.lang])+'</span>')
        +'<span><span class="railt">'+esc(b.title[S.lang])+'</span><span class="rails">'+esc(t().chapter)+' '+ch+' · '+pr.pct+'%</span></span></button>';
    }).join('')+'</div></div>';
}
/* Phase 53: the catalog — the same LIB, a plain list: search
   (title, subtitle, author, wing) and filters (campaign, kind,
   character — the quote wall's speakers, where the data supports
   it — and reading state). Lore rows wear the seal too; a tap
   walks back to the bookcase with that book open on the table. */
let CAT={q:'', wing:'', kind:'', state:'', chr:''};
/* A quote's speaker is a name — or, for a chorus like the
   quicklings, a per-language name (the quote wall's own data
   carries both shapes). */
function spkName(q){ const sp=q && q.speaker; if(!sp) return ''; return typeof sp==='string'? sp : (sp[S.lang]||sp.es||sp.en||''); }
function catSpeakers(){
  const names=new Set();
  ((CAMP&&CAMP.quotes)||[]).forEach(q=>{ const n=spkName(q); if(n && LIB.some(b=>b.id===q.book)) names.add(n); });
  return [...names].sort();
}
function catHTML(){
  const spk=catSpeakers();
  return '<div class="catbox"><div class="catctl">'
    +'<input type="search" id="catQ" placeholder="'+esc(t().catSearch)+'" value="'+esc(CAT.q)+'" aria-label="'+esc(t().catSearch)+'">'
    +'<select id="catWing" aria-label="'+esc(t().fAllWings)+'"><option value="">'+esc(t().fAllWings)+'</option>'
    +WINGS.map(w=>'<option value="'+esc(w.id)+'"'+(CAT.wing===w.id?' selected':'')+'>'+esc(w.name[S.lang]||w.name.es||w.id)+'</option>').join('')+'</select>'
    +'<select id="catKind" aria-label="'+esc(t().fAllKinds)+'"><option value="">'+esc(t().fAllKinds)+'</option><option value="cronica"'+(CAT.kind==='cronica'?' selected':'')+'>'+esc(t().fKindCronica)+'</option><option value="lore"'+(CAT.kind==='lore'?' selected':'')+'>'+esc(t().fKindLore)+'</option></select>'
    +(spk.length? '<select id="catChr" aria-label="'+esc(t().fAllChars)+'"><option value="">'+esc(t().fAllChars)+'</option>'+spk.map(n=>'<option value="'+esc(n)+'"'+(CAT.chr===n?' selected':'')+'>'+esc(n)+'</option>').join('')+'</select>':'')
    +'<select id="catState" aria-label="'+esc(t().fAllStates)+'"><option value="">'+esc(t().fAllStates)+'</option><option value="new"'+(CAT.state==='new'?' selected':'')+'>'+esc(t().stateNew)+'</option><option value="mid"'+(CAT.state==='mid'?' selected':'')+'>'+esc(t().stateMid)+'</option></select>'
    +'</div><div class="catlist" id="catList">'+catRowsHTML()+'</div></div>';
}
function catRowsHTML(){
  const q=CAT.q.trim().toLowerCase();
  const rows=LIB.filter(b=>{
    if(CAT.wing && b.wing!==CAT.wing) return false;
    if(CAT.kind && bookKind(b)!==CAT.kind) return false;
    if(CAT.chr && !((CAMP&&CAMP.quotes)||[]).some(x=>x.book===b.id && spkName(x)===CAT.chr)) return false;
    const pct=bookProgress(b).pct;
    if(CAT.state==='new' && pct!==0) return false;
    if(CAT.state==='mid' && !(pct>0 && pct<100)) return false;
    if(q){
      const hay=[b.title.es||'', b.title.en||'', (b.subtitle||{}).es||'', (b.subtitle||{}).en||'', b.author||'', wingName(b.wing||'')].join(' ').toLowerCase();
      if(!hay.includes(q)) return false;
    }
    return true;
  });
  if(!rows.length) return '<div class="catempty">'+esc(t().catEmpty)+'</div>';
  return rows.map(b=>{
    const pct=bookProgress(b).pct;
    const st=pct===0? t().stateNew : pct>=100? t().stateDone : t().stateMid+' · '+pct+'%';
    const lore=bookKind(b)==='lore';
    const parts=[]; const wn=wingName(b.wing||''); if(wn) parts.push(wn);
    if(b.tomo) parts.push(t().tomoWord+' '+roman(b.tomo));
    if(lore) parts.push(t().fKindLore);
    if(isSerial(b)) parts.push(t().serialMark);
    parts.push(st);
    return '<button type="button" class="catrow" data-cat="'+b.id+'">'
      +(lore? '<span class="seal" aria-hidden="true">✶</span>':'')
      +'<span class="ct"><span class="ctt">'+esc(b.title[S.lang])+'</span>'
      +'<span class="ctm">'+esc(parts.join(' · '))+'</span></span></button>';
  }).join('');
}
function bindCat(){
  const list=document.getElementById('catList'); if(!list) return;
  const bindRows=()=>{ list.querySelectorAll('[data-cat]').forEach(r=>r.onclick=()=>{ S.shelfView='case'; S.shelfPick=r.dataset.cat; save(); renderShelf(); const d=document.getElementById('bkd-'+r.dataset.cat); if(d) d.scrollIntoView({behavior: tavReduced()? 'auto':'smooth', block:'nearest'}); }); };
  const sync=()=>{
    const val=id=>{ const el=document.getElementById(id); return el? el.value : ''; };
    CAT={q:val('catQ'), wing:val('catWing'), kind:val('catKind'), state:val('catState'), chr:val('catChr')};
    list.innerHTML=catRowsHTML(); bindRows();
  };
  const q=document.getElementById('catQ'); if(q) q.oninput=sync;
  ['catWing','catKind','catState','catChr'].forEach(id=>{ const el=document.getElementById(id); if(el) el.onchange=sync; });
  bindRows();
}

function shelfxRender(){
  view={name:'shelf', bookId:null};
  ctlHide();
  FB.unwatchReaction();
  document.getElementById('progress').style.width='0';
  let html='';
  if(!LIB.length){
    /* Phase 39: an empty shelf is a DIAGNOSIS, not a dead end —
       it says what may have happened and offers the way back in
       place (retryData re-runs the data load; no page reload). */
    html+='<div class="shelfempty"><p class="empty">'+esc(t().empty)+'</p>'
      +'<p class="emptynote">'+esc(t().emptyNote)+'</p>'
      +'<button class="btn primary" type="button" data-retry>'+esc(t().shelfRetry)+'</button></div>';
  }
  else if(S.shelfView==='cat'){
    html+=shelfBarHTML()+catHTML();
  }
  else{
    html+=chronHTML(); /* Phase 16: Ask the chronicler crowns the shelf */
    html+=railHTML();
    html+=shelfBarHTML();
    /* Phase 53: wings by campaign; inside each wing the
       chronicles' board and the lore board, each under its
       brass plaque. Chronicles stand in tomo order. */
    const firstWing=(WINGS[0]&&WINGS[0].id)||'casa';
    const wingIds=[];
    LIB.forEach(b=>{ const w=b.wing||firstWing; if(!wingIds.includes(w)) wingIds.push(w); });
    html+='<div class="bookcase">'+wingIds.map(wid=>{
      const inWing=LIB.filter(b=>(b.wing||firstWing)===wid);
      let s='<section class="wing" data-wing="'+esc(wid)+'">'
        +(wingName(wid)? '<div class="wingplaque">'+esc(wingName(wid))+'</div>':'');
      [['cronica', t().plaqueCronica], ['lore', t().plaqueLore]].forEach(([kind, plaque])=>{
        const bs=inWing.filter(b=>bookKind(b)===kind);
        if(kind==='cronica') bs.sort((a,b)=>((a.tomo||99)-(b.tomo||99)));
        if(!bs.length) return;
        s+='<div class="caseboard" data-kind="'+kind+'"><div class="plaque">'+esc(plaque)+'</div><div class="boardrow">'
          +bs.map(spineHTML).join('')+'</div><div class="plank" aria-hidden="true"></div></div>';
      });
      return s+'</section>';
    }).join('')+'</div>'
    +'<div class="booktable">'+LIB.map(bookDetailHTML).join('')+'</div>';
  }
  app.innerHTML=html;
  const retryBtn=app.querySelector('[data-retry]');
  if(retryBtn) retryBtn.onclick=()=>retryData(retryBtn);
  bindChron();
  app.querySelectorAll('[data-view]').forEach(btn=>btn.onclick=()=>{ S.shelfView=btn.dataset.view; save(); renderShelf(); });
  app.querySelectorAll('.spine').forEach(sp=>sp.onclick=()=>shelfTap(sp.dataset.spine));
  app.querySelectorAll('[data-rail]').forEach(btn=>btn.onclick=()=>{ const b=findBook(btn.dataset.rail); if(b) continueReading(b); });
  app.querySelectorAll('button[data-act]').forEach(btn=>btn.onclick=()=>{
    const b=findBook(btn.dataset.id); if(!b) return;
    if(btn.dataset.act==='read') openReader(b.id);
    if(btn.dataset.act==='listen'){ resetFoldForFreshListen(); startPlayback(b, 0, 0); }
    if(btn.dataset.act==='resume'){ const p=listenPos(b.id); startPlayback(b, p.seg||0, p.time||0); }
  });
  if(S.shelfView==='cat' && LIB.length) bindCat();
  markNav();
  animIn();
  window.scrollTo(0,0);
}


/* If the shell painted the shelf before this module arrived (a
   fully-cached data load can beat a deferred script), repaint it
   now that the real shelf exists — the door's fallback is a
   bridge, never a destination. */
try{
  if(typeof curTab==='function' && curTab()==='libro' && view.name==='shelf' && typeof renderApp==='function') renderApp();
}catch(e){}
