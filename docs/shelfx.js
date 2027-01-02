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
   shell's functions the lazy way, at event time.
   Phase 54 (Split Step 3) also moved the jukebox deck here;
   index.html's deck doors delegate to it the same way. */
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


/* Phase 54 (Split Step 3): the tavern's jukebox deck moved in
   beside the shelf. index.html keeps the doors — deckHTML,
   bindDeck, refreshDeck — which delegate to the shelfxDeckHTML /
   shelfxBindDeck / shelfxRefreshDeck entry points below and stay
   silent before this module lands. The deck's featured plaque
   still derives from the shared #music / #amb state in the shell;
   its ambience row now names the CURRENT bed set (Phase 54's
   per-book ambience), not always the tavern's own. */
let deckSel=0;
function deckTracks(){
  if(!CAMP) return [];
  const st=CAMP.soundtrack||null;
  const campName=(CAMP.nextSession&&CAMP.nextSession.campaign[S.lang])||'';
  const rows=[];
  if(st && st.campaignTheme) rows.push({src:st.campaignTheme.src, title:st.campaignTheme.title[S.lang], owner:campName, amb:false, glyph:'✦'});
  rows.push({src:HOME_SRC, title:HOME_TITLE, owner:t().tavern, amb:false, glyph:'⌂'});
  if(st) (st.characterThemes||[]).forEach(th=>{
    const c=(CAMP.characters||[]).find(x=>x.id===th.character);
    rows.push({src:th.src, title:th.title[S.lang], owner:charName(th.character), amb:false, portrait:c? c.portrait : null});
  });
  const feat=featuredBook();
  if(feat && feat.soundtrack) feat.soundtrack.forEach(tr=>rows.push({src:tr.src, title:tr.title[S.lang], owner:feat.title[S.lang], amb:false, glyph:({feast:'❦', starhunt:'★', bavlorna:'☾'})[tr.id]||'✦'}));
  const ac=ambCur();
  rows.push({src:ambCurSrc(), title:ac.set.name[S.lang]||ac.set.name.es, owner:ac.book? ac.owner : t().forReading, amb:true, glyph:'∿'});
  rows.push({src:FANFARE_SRC, title:FANFARE_TITLE, owner:t().fanfareOwner, amb:false, glyph:'⚑'});
  return rows;
}
function shelfxDeckHTML(){
  const rows=deckTracks();
  if(!rows.some(r=>r.src)) return '';
  const feat=rows[deckIndex()]||rows[0];
  const teaser=feat? (feat.owner+' — '+feat.title) : '';
  let h='<section class="ost deck" aria-label="'+esc(t().jukebox)+'">'
    +'<div class="deck-home"><button class="btn primary" type="button" data-trackbtn data-track="'+esc(HOME_SRC)+'" data-label="♪ '+esc(t().homeMusic)+'">♪ '+esc(t().homeMusic)+' ▶</button>'
    +'<span class="hero-music-t">'+esc(HOME_TITLE)+'</span></div>'
    +'<div class="deck-main">'
    +'<button type="button" class="deck-nav" data-deckprev aria-label="'+esc(t().deckPrev)+'">⏮</button>'
    +'<button type="button" class="deck-play" data-deckplay aria-label="">▶</button>'
    +'<div class="deck-info"><div class="deck-k"></div><div class="deck-t"></div><div class="deck-n"></div></div>'
    +'<button type="button" class="deck-nav" data-decknext aria-label="'+esc(t().deckNext)+'">⏭</button>'
    +'</div>'
    +'<div class="deck-chips">'
    +rows.map((r,i)=>{
      const lbl=r.owner+' — '+r.title;
      const inner=r.portrait? '<img src="'+esc(imgW(r.portrait))+'" alt="">' : '<span aria-hidden="true">'+r.glyph+'</span>';
      const attrs=r.amb? 'data-ambchip' : 'data-track="'+esc(r.src||'')+'"';
      return '<button type="button" class="dchip" data-deckchip="'+i+'" '+attrs+' aria-label="'+esc(lbl)+'" title="'+esc(lbl)+'"'+(r.src?'':' disabled')+'>'+inner+'<span class="vh">'+esc(lbl)+'</span></button>';
    }).join('')
    +'</div></section>';
  return foldSecHTML('deck', t().jukebox, teaser, '<p class="secsub">'+esc(t().jukeboxSub)+'</p>'+h);
}
function deckIndex(){
  const rows=deckTracks();
  if(!rows.length) return 0;
  /* The featured plaque follows the FOREGROUND (#music) first: since the
     ambience became a bed on its own element, it can play under a track —
     the track is what the deck features, and the ambience chip shows its
     own on/playing state (see refreshDeck). Ambience alone → its row. */
  if(curTrack){ const i=rows.findIndex(r=>!r.amb && !!r.src && r.src===curTrack); if(i>=0) return i; }
  if(curAmb){ const i=rows.findIndex(r=>r.amb); if(i>=0) return i; }
  return Math.max(0, Math.min(deckSel, rows.length-1));
}
function shelfxRefreshDeck(){
  const deck=document.querySelector('.deck'); if(!deck) return;
  const rows=deckTracks(); if(!rows.length) return;
  const i=deckIndex(); deckSel=i;
  const r=rows[i];
  const playing=r.amb? (ambOn && !amb.paused) : (curTrack===r.src && !music.paused);
  deck.querySelector('.deck-t').textContent=r.title;
  deck.querySelector('.deck-k').textContent=r.owner;
  deck.querySelector('.deck-n').textContent=(i+1)+' / '+rows.length;
  const play=deck.querySelector('[data-deckplay]');
  play.textContent=playing? '⏸':'▶';
  play.setAttribute('aria-label', (playing? t().deckPause : t().deckPlay)+' · '+r.title);
  deck.querySelectorAll('[data-deckchip]').forEach(ch=>{
    const ci=parseInt(ch.getAttribute('data-deckchip'),10);
    const isAmb=ci===rows.findIndex(r=>r.amb);
    ch.classList.toggle('on', ci===i || (isAmb && ambOn));
    ch.classList.toggle('playing', (ci===i && playing) || (isAmb && ambOn && !amb.paused));
  });
}
function deckPlay(){
  const rows=deckTracks(); const r=rows[deckIndex()];
  if(!r || !r.src) return;
  if(r.amb) ambienceTap(); else toggleTrack(r.src);
  shelfxRefreshDeck();
}
function deckStep(d){
  const rows=deckTracks(); const n=rows.length; if(!n) return;
  let i=deckIndex();
  for(let k=0;k<n;k++){ i=(i+d+n)%n; if(rows[i].src) break; }
  deckSel=i;
  const r=rows[i]; if(!r || !r.src) return;
  if(r.amb){ unmuteForPlay(); if(!ambOn) toggleAmbience(); else engageAmbience(); }
  else toggleTrack(r.src);
  shelfxRefreshDeck();
}
function shelfxBindDeck(root){
  const deck=(root||document).querySelector('.deck'); if(!deck) return;
  const play=deck.querySelector('[data-deckplay]'); if(play) play.onclick=deckPlay;
  const pv=deck.querySelector('[data-deckprev]'); if(pv) pv.onclick=()=>deckStep(-1);
  const nx=deck.querySelector('[data-decknext]'); if(nx) nx.onclick=()=>deckStep(1);
  deck.querySelectorAll('[data-deckchip]').forEach(ch=>{
    ch.onclick=()=>{
      const rows=deckTracks();
      const i=parseInt(ch.getAttribute('data-deckchip'),10);
      const r=rows[i];
      if(!r || !r.src) return;
      deckSel=i;
      if(r.amb) ambienceTap(); else toggleTrack(r.src);
      shelfxRefreshDeck();
    };
  });
  shelfxRefreshDeck();
}


/* If the shell painted the shelf before this module arrived (a
   fully-cached data load can beat a deferred script), repaint it
   now that the real shelf exists — the door's fallback is a
   bridge, never a destination. */
try{
  if(typeof curTab==='function' && curTab()==='libro' && view.name==='shelf' && typeof renderApp==='function') renderApp();
}catch(e){}


/* Phase 54: the same bridge for the deck — if Inicio painted
   before this module arrived, repaint so the deck takes its
   place beside the tavern. */
try{
  if(typeof curTab==='function' && curTab()==='inicio' && view.name!=='reader' && !document.querySelector('.deck') && shelfxDeckHTML() && typeof renderApp==='function') renderApp();
}catch(e){}


/* ================================================================
   THE INSTALL KIT (Phase 38's card, moved here at Phase 56 —
   Split Step 4). The shell keeps two thin doors
   (installSectionHTML / renderInstall) and the __p38Test hooks
   delegate to window.__instKit below. The captured
   beforeinstallprompt can only be spent once; the card tells
   the truth about the platform it finds.
   ================================================================ */
let bipEvent=null;        /* the captured beforeinstallprompt, or null */
let instAccepted=false;   /* this session only: an install was accepted */
let instChoice=null;      /* the last prompt outcome (the house's tests read it) */
function installStandalone(){
  try{ if(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true; }catch(e){}
  return navigator.standalone===true;
}
function installIsIOS(){
  const ua=navigator.userAgent||'';
  if(/iphone|ipad|ipod/i.test(ua)) return true;
  return navigator.platform==='MacIntel' && (navigator.maxTouchPoints||0)>1; /* an iPad wearing a Mac's user agent */
}
function installPlatform(){
  if(installStandalone()) return 'standalone';
  if(bipEvent) return 'prompt';
  if(installIsIOS()) return 'ios';
  return 'generic';
}
function installCapture(e){
  if(e && e.preventDefault) e.preventDefault();
  bipEvent=e||null;
  shelfxRenderInstall();
}
window.addEventListener('beforeinstallprompt', installCapture);
window.addEventListener('appinstalled', ()=>{ bipEvent=null; instAccepted=true; shelfxRenderInstall(); });
function shelfxInstallSectionHTML(){
  if(installStandalone() || S.installOff || instAccepted) return '';
  return '<section class="board instboard" id="instBoard"><h2 class="board-ttl">'+esc(t().instTitle)+'</h2><div id="instSlot"></div></section>';
}
function shelfxRenderInstall(){
  const slot=document.getElementById('instSlot'); if(!slot) return;
  const plat=installPlatform();
  let h='<div class="inst"><p>'+esc(t().instBody)+'</p>';
  if(plat==='prompt'){
    h+='<div class="instrow"><button class="btn primary" id="instGo" type="button">'+esc(t().instBtn)+'</button>'
      +'<button class="btn" id="instNo" type="button">'+esc(t().instNotNow)+'</button></div>';
  }else{
    const steps=(plat==='ios'? [t().instIos1, t().instIos2, t().instIos3] : [t().instGen1, t().instGen2, t().instGen3]);
    h+='<ol class="inststeps">'+steps.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol>'
      +'<div class="instrow"><button class="btn" id="instNo" type="button">'+esc(t().instNotNow)+'</button></div>';
  }
  slot.innerHTML=h+'</div>';
  const go=slot.querySelector('#instGo');
  if(go) go.onclick=installPrompt;
  const no=slot.querySelector('#instNo');
  if(no) no.onclick=installDismiss;
}
function installDismiss(){
  S.installOff=true; save();
  const b=document.getElementById('instBoard'); if(b) b.remove();
}
async function installPrompt(){
  const e=bipEvent;
  if(!e){ shelfxRenderInstall(); return; }
  bipEvent=null; /* a captured prompt can be spent only once */
  try{ e.prompt(); instChoice=await e.userChoice; }catch(err){ instChoice=null; }
  if(instChoice && instChoice.outcome==='accepted'){
    instAccepted=true;
    const b=document.getElementById('instBoard'); if(b) b.remove();
  }else shelfxRenderInstall(); /* declined at the platform dialog: the card falls back to the menu steps, truthfully */
}
let fakeBIP=null;
function installSimulateBIP(){
  fakeBIP={ prompted:false, preventDefault(){}, prompt(){ this.prompted=true; }, userChoice:Promise.resolve({outcome:'accepted'}) };
  installCapture(fakeBIP);
}
window.__instKit={
  platform:installPlatform, standalone:installStandalone, ios:installIsIOS,
  bip:()=>!!bipEvent, choice:()=>instChoice, accepted:()=>instAccepted,
  dismiss:installDismiss, simulate:installSimulateBIP, fakePrompted:()=>!!(fakeBIP && fakeBIP.prompted)
};
/* If Comunidad painted before this module landed, fill the
   install slot now that the kit exists. */
try{
  if(typeof curTab==='function' && curTab()==='comunidad' && document.getElementById('instSlot')) shelfxRenderInstall();
}catch(e){}

/* Phase 57 (Split Step 5): the narration's resilience kit lives
   here — Listen Together's position helpers (moved from
   index.html, which stands at its size pin) and the stall
   watchdog. Everything is reached at event time, through the
   shared script scope, the lazy way this file always has. */
function ltRoomLink(code){ try{ return location.origin+location.pathname+'?room='+code; }catch(e){ return '?room='+code; } }
function ltAtMs(d){
  if(!d) return 0;
  if(d.at) return d.at;
  const u=d.updatedAt; if(u==null) return 0;
  if(typeof u==='number') return u;
  if(typeof u.toMillis==='function') return u.toMillis();
  if(u.seconds) return u.seconds*1000;
  return 0;
}
/* A guest's target never lands past the segment's own end:
   an overshooting snapshot used to seek past the end, fire
   `ended`, advance, and be dragged back by the next snapshot —
   stop/start churn at a chapter's tail. The package duration
   is the segment's declared length; without one, the target
   stands unclamped above zero. */
function ltClamp(pos, seg){
  const dur=seg? (seg.duration||0) : 0;
  return dur>0? Math.max(0, Math.min(pos, dur)) : Math.max(0, pos);
}
/* Phase 58 (Victor's ruling, 2027-01-01): rooms follow the
   HOST's speed — a deliberate reversal of Phase 26's rate-free
   room. The host publishes its playback rate in the room state
   (ltState/ltPublish, index.html); a synced guest plays at it
   (ltApplyRoom), projects with it (ltExpected), and drifts
   around it (ltDriftTick via ltBase). ltRateOf reads a room
   doc's published rate and validates it against the house list
   (SPEED_RATES, index.html) — a pre-72 doc carries none and
   reads as 1×, the rate the old projection silently assumed.
   ltBase is THIS device's working base: a synced guest's base
   is the host's rate; everyone else's — the host, a solo
   listener, a stepped-out guest — is their own speedBase().
   Leaving a room, or the room ending, restores the listener's
   own speed at the teardown/close seams, as it always has. */
function ltRateOf(d){
  const r=d? d.rate : 0;
  return (typeof SPEED_RATES!=='undefined' && SPEED_RATES.indexOf(r)>=0)? r : 1;
}
function ltBase(){
  try{
    if(typeof LT!=='undefined' && LT.mode==='guest' && !LT.steppedOut && LT.room && !LT.room.closed)
      return ltRateOf(LT.room);
  }catch(e){}
  return speedBase();
}
/* The stall watchdog: the narration element has an `error`
   handler (the source walk) and an `ended` handler, but a
   mid-stream hang — the GitHub door's NAT64 class, a route
   that neither answers nor refuses — fires NEITHER. Playback
   froze forever, and in a Listen Together room the host kept
   publishing the frozen position, so the whole room froze
   with it. The watchdog ticks every 2 s: while the element
   is playing (not paused, not ended) over a loaded segment,
   a currentTime that has not advanced for 7 s is a hang —
   recover by re-running the source walk (applySource) at the
   frozen position, advancing the attempt exactly as the
   error handler does; if the chain is exhausted, restart it
   from the top (applySource itself steps over doors already
   marked down). At most 3 consecutive recoveries per segment;
   any progress, pause, end, or segment change re-arms it. */
let stallLast=-1, stallSince=0, stallTries=0, stallKey='';
function stallTick(now){
  try{
    if(typeof audio==='undefined' || typeof P==='undefined') return;
    now=now||Date.now();
    if(!P.book || !P.queue || !P.queue.length){ stallLast=-1; return; }
    if(audio.paused || audio.ended){ stallLast=-1; stallTries=0; return; }
    const seg=P.queue[P.idx]; if(!seg){ stallLast=-1; return; }
    const key=P.book.id+':'+S.lang+':'+P.idx;
    if(key!==stallKey){ stallKey=key; stallTries=0; stallLast=-1; }
    const ct=audio.currentTime||0;
    if(stallLast<0 || Math.abs(ct-stallLast)>0.05){ stallLast=ct; stallSince=now; stallTries=0; return; }
    if(now-stallSince<7000 || stallTries>=3) return;
    stallTries++; stallSince=now;
    P.attempt=(P.attempt||0)+1;
    if(!applySource(seg, P.attempt, ct, true)){ P.attempt=0; applySource(seg, 0, ct, true); }
  }catch(e){}
}
setInterval(()=>stallTick(), 2000);
/* Test hooks (Phase 57): the clamp and the watchdog's state,
   exposed the way the earlier phases expose theirs. */
window.__p57Test={
  clamp:ltClamp,
  stall:{ tick:stallTick, state:()=>({last:stallLast, since:stallSince, tries:stallTries, key:stallKey}) }
};
/* Test hooks (Phase 58): the room-rate seams — the published
   rate's validation and this device's working base. */
window.__p58Test={ rateOf:ltRateOf, base:ltBase };
