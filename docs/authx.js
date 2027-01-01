'use strict';
/* authx.js — the sign-in module (Phase 52, Split Step 1: the
   Horizon-3 split's first cut, forced by this fix — index.html
   had 59 B of headroom). The doors' markup/binding, the mail
   states, the FB mail methods, and the Phase 52 doors (Google
   by token, paste-to-complete) live here. Loaded deferred,
   AFTER the main script defines FB and the helpers, BEFORE
   DOMContentLoaded — so FB.boot always finds the mail methods
   attached. Precached (sw.js CORE); AUTHX_SHELL is stamped by
   harness/stamp-version.js from version.json, never by hand.
   If this file fails to load, signInMethodsSafe() degrades
   both surfaces to the honest "connecting" state. */
const AUTHX_SHELL=59;
/* Google Identity Services web client ID — a public identifier
   (it names the app to Google; it is not a secret), read from
   the Firebase console for project la-liga-del-desayuno. */
const GIS_CLIENT_ID='416060125869-iko4d0vk6uge589qmmpu219340qnj17l.apps.googleusercontent.com';

/* The two doors' markup, shared by the account strip and the
   corner's gate. ORDER IS HONEST: where redirect goes first
   (authPrefersRedirect) the email door leads, badged; in a real
   browser Google leads. In a webview the Google door is not
   offered (the escape card stands there). Phase 52: the Google
   block carries the GIS slot (#pfxGis) above the house button —
   GISX.mount puts Google's own button in the slot; the house
   button is the loading state and the standing fallback into
   the Phase 51 chain (FB.signInGoogle). */
function signInMethodsHTML(pfx, connecting){
  const mailFirst=authPrefersRedirect();
  const gBlock='<div class="giswrap"><div class="gisslot" id="'+pfx+'Gis"></div>'
    +'<button class="btn primary" id="'+pfx+'Google" type="button"'
    +((FB.authBusy||connecting)? ' disabled aria-busy="true"':'')+'>'
    +esc(connecting? t().acctConnecting : (FB.authBusy? t().acctBusy : t().acctIn))+'</button></div>';
  const mBlock='<div class="mailbox">'
    +'<div class="mailttl">'+esc(t().acctInMail)
    +(mailFirst? ' <span class="mailrec">'+esc(t().acctMailRec)+'</span>':'')+'</div>'
    +'<div class="mailrow"><input type="email" id="'+pfx+'Mail" inputmode="email" autocomplete="email" placeholder="'+esc(t().acctMailPh)+'" value="'+esc(FB.mailDraft||'')+'"'+(connecting? ' disabled':'')+'>'
    +'<button class="btn" id="'+pfx+'MailSend" type="button"'+((FB.mailBusy||connecting)? ' disabled aria-busy="true"':'')+'>'
    +esc(FB.mailBusy? t().acctMailSending : t().acctMailSend)+'</button></div>'
    +'<p class="anote">'+esc(t().acctMailNote)+'</p></div>';
  const wv=!connecting && authWebview();
  const inner=wv? wvCardHTML(pfx)+mBlock : (mailFirst? mBlock+gBlock : gBlock+mBlock);
  return '<div class="acctmethods">'+inner+'</div>'
    +(FB.authStalled && !connecting? '<p class="ahint">'+esc(t().acctStallHint)+'</p>':'');
}
function bindSignInMethods(root, pfx){
  const g=root.querySelector('#'+pfx+'Google');
  if(g) g.onclick=()=>{ FB.signInGoogle(); };
  const cp=root.querySelector('#'+pfx+'WvCopy');
  if(cp) cp.onclick=()=>{
    const inp=root.querySelector('#'+pfx+'WvLink');
    const manual=()=>{ if(inp){ inp.focus(); inp.select(); } };
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(wvUrl()).then(()=>{ cp.textContent=t().acctWvCopied; }, manual);
    } else manual();
  };
  const inp=root.querySelector('#'+pfx+'Mail');
  if(inp) inp.oninput=()=>{ FB.mailDraft=inp.value; };
  const send=root.querySelector('#'+pfx+'MailSend');
  if(send) send.onclick=()=>{ FB.sendMailLink(inp? inp.value : FB.mailDraft); };
  GISX.mount(pfx);
}
/* The mail door's follow-up states, likewise shared. Phase 52:
   the sent state also carries the PASTE row — copy the link out
   of the email, paste it here, and the sign-in completes in
   THIS app (FB.finishMailPaste), not in whichever browser
   opens links. */
function mailSentHTML(){
  const left=Math.max(0, Math.ceil((FB.mailResendAt-Date.now())/1000));
  return '<div class="acct"><p class="anote" aria-live="polite">'
    +esc(t().acctMailSent.replace('{mail}', FB.mailSentTo||''))+'</p>'
    +'<p class="anote">'+esc(t().acctMailPasteNote)+'</p>'
    +'<div class="mailrow"><input type="text" id="mailPaste" autocomplete="off" placeholder="'+esc(t().acctMailPastePh)+'">'
    +'<button class="btn" id="mailPasteGo" type="button">'+esc(t().acctMailPasteBtn)+'</button></div>'
    +'<div class="mailrow"><button class="btn" id="mailResend" type="button"'
    +(left>0||FB.mailBusy? ' disabled':'')+'>'
    +esc(FB.mailBusy? t().acctMailSending : (left>0? t().acctMailResend+' ('+left+')' : t().acctMailResend))+'</button>'
    +'<button class="btn" id="mailAgain" type="button">'+esc(t().acctMailAgain)+'</button></div></div>';
}
function bindMailSent(root){
  const r=root.querySelector('#mailResend'); if(r) r.onclick=()=>{ FB.mailResend(); };
  const a=root.querySelector('#mailAgain'); if(a) a.onclick=()=>{ FB.mailUseAnother(); };
  const pg=root.querySelector('#mailPasteGo');
  if(pg) pg.onclick=()=>{ const inp=root.querySelector('#mailPaste'); FB.finishMailPaste(inp? inp.value : ''); };
}
function mailAskHTML(){
  return '<div class="acct"><p class="anote">'+esc(t().acctMailAsk)+'</p>'
    +'<div class="mailrow"><input type="email" id="mailAskIn" inputmode="email" autocomplete="email" placeholder="'+esc(t().acctMailPh)+'" value="'+esc(FB.mailDraft||'')+'">'
    +'<button class="btn primary" id="mailAskGo" type="button"'+(FB.mailCompleting? ' disabled aria-busy="true"':'')+'>'
    +esc(t().acctMailFinish)+'</button></div></div>';
}
function bindMailAsk(root){
  const inp=root.querySelector('#mailAskIn');
  if(inp) inp.oninput=()=>{ FB.mailDraft=inp.value; };
  const go=root.querySelector('#mailAskGo');
  if(go) go.onclick=()=>{ FB.finishMailLink(inp? inp.value : FB.mailDraft); };
}
/* The paste parser (Phase 52): whatever the player copied —
   the full Firebase link, a link with extra parameters, or a
   bare code — becomes the synthetic sign-in URL the SDK
   completes against, built on the canonical door with this
   app's apiKey when the config is at hand. Anything else: null. */
function mailPasteParse(txt){
  txt=String(txt==null? '' : txt).trim();
  if(!txt) return null;
  let code=null;
  const m=/[?&]oobCode=([^&#\s]+)/.exec(txt);
  if(m){ try{ code=decodeURIComponent(m[1]); }catch(e){ code=m[1]; } }
  if(!code && /^[A-Za-z0-9_-]{12,}$/.test(txt)) code=txt;
  if(!code) return null;
  let key='';
  try{ key=(window.FIREBASE_CONFIG && window.FIREBASE_CONFIG.apiKey)||''; }catch(e){}
  return SITE_URL+'?mode=signIn&oobCode='+encodeURIComponent(code)
    +(key? '&apiKey='+encodeURIComponent(key):'')
    +'&lang='+((typeof S!=='undefined' && S.lang==='en')? 'en':'es');
}
/* Google by token (Phase 52): GIS renders its official button
   INSIDE the page; the credential response is an ID token, and
   FB.signInGoogleToken exchanges it for a Firebase session
   minted in this very context — no popup, no redirect, no
   leaving the app. Loaded LAZILY, on first need, never at boot.
   One Tap is never auto-prompted: button only. Any failure
   leaves the house button standing (the Phase 51 chain). In a
   webview GIS is not mounted at all. */
const GISX={
  state:'idle', initedFor:null, _waiters:null, failedAt:0,
  load(cb){
    if(window.google && window.google.accounts && window.google.accounts.id){ GISX.state='ready'; cb(true); return; }
    if(GISX.state==='ready'){ cb(true); return; }
    /* A failure is not a life sentence: the latch holds for
       half a minute (re-renders must not thrash the network),
       then a fresh surface may try again. */
    if(GISX.state==='failed' && (Date.now()-(GISX.failedAt||0))<30000){ cb(false); return; }
    if(GISX.state==='loading'){ GISX._waiters.push(cb); return; }
    GISX.state='loading'; GISX._waiters=[cb];
    const done=(ok)=>{
      GISX.state=ok? 'ready':'failed'; if(!ok) GISX.failedAt=Date.now();
      (GISX._waiters||[]).splice(0).forEach(f=>{ try{ f(ok); }catch(e){} });
    };
    try{
      const sc=document.createElement('script');
      sc.src='https://accounts.google.com/gsi/client'; sc.async=true;
      sc.onload=()=>done(!!(window.google && window.google.accounts && window.google.accounts.id));
      sc.onerror=()=>done(false);
      (document.head||document.documentElement).appendChild(sc);
    }catch(e){ done(false); }
  },
  mount(pfx){
    if(typeof FB==='undefined' || FB.authBusy || FB.isGoogle) return;
    if(authWebview()) return;
    if(!document.getElementById(pfx+'Gis')) return;
    GISX.load(ok=>{ if(ok) GISX.renderBtn(pfx); });
  },
  renderBtn(pfx){
    const el=document.getElementById(pfx+'Gis'); if(!el) return;
    try{
      if(GISX.initedFor!==S.lang){
        window.google.accounts.id.initialize({client_id:GIS_CLIENT_ID, callback:GISX.onCredential,
          locale:(S.lang==='en'? 'en':'es')});
        GISX.initedFor=S.lang;
      }
      el.innerHTML='';
      window.google.accounts.id.renderButton(el, {theme:'filled_black', size:'large',
        text:'signin_with', shape:'rectangular', logo_alignment:'left', width:280});
      const hb=document.getElementById(pfx+'Google'); if(hb) hb.style.display='none';
    }catch(e){ /* GIS stumbled: the house button stays, and it is the fallback */ }
  },
  onCredential(resp){
    if(resp && resp.credential){ FB.signInGoogleToken(resp.credential); return; }
    FB._authMethod='token'; FB.authFail({code:'auth/gis-no-credential'});
  }
};
/* The FB auth methods that live here (the rest of FB stays in
   index.html): the whole email-link door (Phase 21, behavior
   unchanged — one completion core shared by the clicked link
   and the pasted one), plus the two Phase 52 completions.
   Attached at module load; FB.boot finds them in place. */
Object.assign(FB, {
  /* Email-link sign-in (Phase 21): the credential rides IN the
     URL. Same-device returns read the address from localStorage
     (MAIL_EMAIL_KEY); a link opened elsewhere is asked inline
     (mailNeedsEmail). Failures land in mailFail. --- */
  mailStoredEmail(){
    try{ return localStorage.getItem(MAIL_EMAIL_KEY)||null; }catch(e){ return null; }
  },
  mailFail(err){
    this.authErr={code:(err&&err.code)||'auth/unknown', method:'mail', both:false};
    this.authFailBeacon('mail', this.authErr.code);
    this.authNote('mail', false, this.authErr.code);
    this.mailBusy=false;
    renderAccount(); renderCorner();
  },
  sendMailLink(email){
    if(typeof firebase==='undefined' || !firebase.auth){ this.mailFail({code:'auth/sdk-unavailable'}); return; }
    email=String(email||'').trim();
    if(!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){ this.mailFail({code:'auth/invalid-email'}); return; }
    this.authErr=null; this.mailBusy=true; this.mailDraft=email; renderAccount(); renderCorner();
    let p;
    try{ p=firebase.auth().sendSignInLinkToEmail(email, {url:SITE_URL, handleCodeInApp:true}); }
    catch(e){ this.mailFail(e); return; }
    Promise.resolve(p).then(()=>{
      FB.mailBusy=false; FB.mailSentTo=email;
      try{ localStorage.setItem(MAIL_EMAIL_KEY, email); }catch(e){}
      FB.mailResendAt=Date.now()+60000;
      FB.mailTickStart();
      renderAccount(); renderCorner();
    }).catch(err=>{ FB.mailFail(err); });
  },
  mailResend(){
    if(Date.now()<this.mailResendAt || this.mailBusy) return;
    const to=this.mailSentTo || this.mailStoredEmail();
    if(to) this.sendMailLink(to);
  },
  mailUseAnother(){
    this.mailSentTo=null; this.mailResendAt=0; this.authErr=null;
    try{ localStorage.removeItem(MAIL_EMAIL_KEY); }catch(e){}
    renderAccount(); renderCorner();
  },
  mailTickStart(){
    if(this._mailTick) clearTimeout(this._mailTick);
    const step=()=>{
      this._mailTick=null;
      if(!this.mailSentTo) return;
      renderAccount(); renderCorner();
      if(Date.now()<this.mailResendAt) this._mailTick=setTimeout(step, 5000);
    };
    this._mailTick=setTimeout(step, 5000);
  },
  checkMailLink(){
    try{
      if(typeof firebase==='undefined' || !firebase.auth) return false;
      if(!firebase.auth().isSignInWithEmailLink(window.location.href)) return false;
      const stored=this.mailStoredEmail();
      if(stored){ this.finishMailLink(stored); }
      else { this.mailNeedsEmail=true; renderAccount(); renderCorner(); }
      return true;
    }catch(e){ return false; }
  },
  /* The one completion core, two carriers: the clicked link
     (the page URL, cleaned afterwards) and the pasted link
     (a synthetic URL; the address bar was never touched). */
  completeMailLink(email, url, clean){
    this.mailNeedsEmail=false; this.mailCompleting=true; this.authReturning=true;
    this._authAttemptLive=true; this._authMethod='mail';
    renderAccount(); renderCorner();
    let p;
    try{ p=firebase.auth().signInWithEmailLink(email, url); }
    catch(e){ this.mailCompleting=false; this.authReturning=false; if(clean) this.cleanMailUrl(); this.mailFail(e); return; }
    Promise.resolve(p).then(()=>{
      FB.mailCompleting=false; FB.authReturning=false; FB.mailSentTo=null;
      try{ localStorage.removeItem(MAIL_EMAIL_KEY); }catch(e){}
      if(clean) FB.cleanMailUrl();
      FB.authNote('mail', true, null);
      renderAccount(); renderCorner();
    }).catch(err=>{
      FB.mailCompleting=false; FB.authReturning=false;
      if(clean) FB.cleanMailUrl();
      FB.mailFail(err);
    });
  },
  finishMailLink(email){
    email=String(email||'').trim();
    if(!email){ this.mailNeedsEmail=true; renderAccount(); renderCorner(); return; }
    this.completeMailLink(email, window.location.href, true);
  },
  /* Paste-to-complete (Phase 52): the session is minted HERE,
     in the app the player is standing in — not in whichever
     browser opens links. A paste with no code is a friendly
     error (method 'mailpaste'), never a dead end; the emailed
     link still works the old way. */
  finishMailPaste(txt){
    const url=mailPasteParse(txt);
    const email=this.mailSentTo || this.mailStoredEmail();
    if(!url || !email){
      this.authErr={code:'auth/invalid-paste', method:'mailpaste', both:false};
      this.authFailBeacon('mail', 'auth/invalid-paste');
      this.authNote('mailpaste', false, 'auth/invalid-paste');
      renderAccount(); renderCorner(); return;
    }
    this.authErr=null;
    this.completeMailLink(email, url, false);
  },
  cleanMailUrl(){
    try{
      const u=new URL(window.location.href);
      ['oobCode','mode','apiKey','lang','continueUrl'].forEach(k=>u.searchParams.delete(k));
      const qs=u.searchParams.toString();
      history.replaceState(null,'',u.pathname+(qs? '?'+qs:'')+u.hash);
    }catch(e){}
  },
  /* Google by token (Phase 52): the GIS credential becomes a
     Firebase credential; the session is minted in-page — the
     only Google door the installed app can complete. A rejected
     credential hands the player to the Phase 51 chain. Success
     is recorded by the auth-state listener via _authAttemptLive. */
  signInGoogleToken(token){
    if(typeof firebase==='undefined' || !firebase.auth){ this.authFail({code:'auth/sdk-unavailable'}); return; }
    this.authErr=null; this._authMethod='token'; this._authAttemptLive=true;
    this.authBusyStart(); renderAccount(); renderCorner();
    let p;
    try{
      const cred=firebase.auth.GoogleAuthProvider.credential(token);
      p=firebase.auth().signInWithCredential(cred);
    }catch(e){ FB.authBusyEnd(); FB.signInGoogle(); return; }
    Promise.resolve(p).then(()=>{ FB.authBusyEnd(); renderAccount(); renderCorner(); })
      .catch(()=>{ FB.authBusyEnd(); FB.signInGoogle(); });
  }
});
