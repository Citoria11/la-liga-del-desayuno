'use strict';
/* Phase 34 suite — things that exist must be VISIBLE: the width
   model. Trigger: the parent's live device-browser fingerprint
   of v40 (540×1170) found four fit defects the DOM suites could
   not see — the orb panel's head overflowed (title ellipsised,
   the Escuchar button's text spilling over the close button),
   the player's sleep and Find-me pills were in the DOM but
   pushed off the bar, and three panel labels truncated.

   jsdom performs NO layout, so this suite models rendered
   widths from the SHIPPED CSS: every font size, padding, gap
   and letter-spacing below is parsed out of index.html's own
   stylesheet, and every label string is read from the live DOM
   (both languages). Text width model, deliberately
   conservative for Cinzel (a wide display serif): capitals
   0.72em, lowercase 0.55em, digits 0.60em, spaces 0.30em,
   symbols/emoji 1.00em, plus the rule's letter-spacing per
   glyph; the player's time text (body serif) uses 0.55em
   digits and a 0.30em colon. A row FITS when the modelled sum
   of its children (plus gaps) is ≤ the modelled inner width
   at 360px and at 540px viewports.

   What the model proves: the shipped sizes and labels cannot
   overflow the modelled boxes — the v40 sums failed these same
   equations by 100–200px, which is exactly the overflow the
   fingerprint photographed. What it cannot prove: real glyph
   advances of the real webfonts on a real phone, sub-pixel
   rounding, and the OS picker's rendering of the native
   chapter select. Those remain the parent's live
   re-fingerprint, as every phase records. */

const fs = require('fs');
const path = require('path');
const { boot, suite } = require('./boot');
const ROOT = path.join(__dirname, '..');
const SITE = path.join(ROOT, 'docs'); /* Phase 49: the served tree */
const BOOK = 'la-torre-que-quiso-celebrar';
const src = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');

/* ---------- the shipped CSS, parsed ---------- */
const ruleMap = {};
{
  const style = ((src.match(/<style>([\s\S]*?)<\/style>/) || [])[1] || '').replace(/\/\*[\s\S]*?\*\//g, '');
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(style))) {
    m[1].split(',').map(x => x.trim()).filter(Boolean)
      .forEach(sel => { ruleMap[sel] = (ruleMap[sel] || '') + ';' + m[2]; }); /* merge, as the cascade does — a selector may carry several rules */
  }
}
const R = (sel) => ruleMap[sel] || '';
const decl = (block, prop) => {
  const m = new RegExp('(?:^|;)\\s*' + prop + '\\s*:\\s*([^;]+)').exec(block);
  return m ? m[1].trim() : null;
};
const rem1 = (v) => { const m = /([\d.]+)rem/.exec(v || ''); return m ? parseFloat(m[1]) * 16 : 0; };
const px1 = (v) => { const m = /([\d.]+)px/.exec(v || ''); return m ? parseFloat(m[1]) : 0; };
/* horizontal padding (left+right) of a padding shorthand */
const padH2 = (v) => {
  const p = (v || '').replace(/calc\([^)]*\)/g, '0px').trim().split(/\s+/).filter(Boolean).map(x => rem1(x) || px1(x));
  if (p.length === 1) return p[0] * 2;
  if (p.length === 2 || p.length === 3) return p[1] * 2;
  if (p.length >= 4) return p[1] + p[3];
  return 0;
};

/* ---------- the text-width model ---------- */
function textW(text, fontPx, lsPx, cinzel) {
  let w = 0;
  for (const ch of String(text)) {
    let f;
    if (ch === ' ') f = 0.30;
    else if (ch === ':') f = 0.30;
    else if (/[0-9]/.test(ch)) f = cinzel ? 0.60 : 0.55;
    else if (/[A-ZÀ-Þ×]/.test(ch)) f = cinzel ? 0.72 : 0.60;
    else if (/[a-zà-ÿ]/.test(ch)) f = cinzel ? 0.55 : 0.50;
    else f = 1.00; /* symbols & emoji at full em — conservative */
    w += f * fontPx + lsPx;
  }
  return w;
}
const lines = (text, fontPx, lsPx, cinzel, avail) => Math.max(1, Math.ceil(textW(text, fontPx, lsPx, cinzel) / avail));

/* modelled inner widths */
const panelCap = (() => { const m = /min\(([\d.]+)px/.exec(decl(R('.ctlpanel'), 'width') || ''); return m ? +m[1] : 0; })();
const panelInset = (() => { const m = /100vw - ([\d.]+)px/.exec(decl(R('.ctlpanel'), 'width') || ''); return m ? +m[1] : 28; })();
const panelInner = (vw) => Math.min(panelCap, vw - panelInset) - padH2(decl(R('.ctlpanel'), 'padding')) - 2;
const playerInner = (vw) => Math.min(760, vw - padH2(decl(R('#player'), 'padding')));

async function openBook(h, id) {
  const { doc, win } = h;
  win.goTab('libro');
  await h.tick(150);
  const btn = doc.querySelector('button[data-act="read"][data-id="' + id + '"]');
  if (btn) btn.click();
  await h.tick(250);
  const orb = doc.getElementById('ctlOrb');
  if (orb && doc.getElementById('ctlPanel').hidden) orb.click();
  await h.tick(150);
  return doc.getElementById('ctlPanel');
}

(async () => {
  const s = suite('test34');

  /* ---------- M: the model's raw materials ---------- */
  s.eq(panelCap, 324, 'M1 the panel cap is 324px, as shipped');
  s.eq(panelInner(360), 298, 'M2 panel inner width at 360px viewport is 298');
  s.eq(panelInner(540), 298, 'M3 panel inner width at 540px viewport is 298 (the cap rules)');
  s.eq(Math.round(playerInner(360) * 10) / 10, 334.4, 'M4 player inner width at 360px is 334.4');
  s.check(playerInner(540) > playerInner(360), 'M5 the player widens with the phone');

  /* CSS facts the fixes stand on */
  s.eq(decl(R('.ctlhead .btn'), 'flex'), 'none', 'M6 the head button is flex:none — it can never be squeezed into spilling');
  s.check(!/text-overflow/.test(R('.segbtn')), 'M7 .segbtn carries no ellipsis — segmented labels wrap');
  s.check(!/nowrap/.test(R('.segbtn')), 'M8 .segbtn carries no nowrap');
  s.check(!/text-overflow/.test(R('.ratoggle')), 'M9 .ratoggle carries no ellipsis — switch labels wrap');
  s.check(!/nowrap/.test(R('.ratoggle')), 'M10 .ratoggle carries no nowrap');
  s.check(/flex:\s*1 1 100%/.test(R('.ctlrow.fontrow .seg5')), 'M11 the letter pills own a full-width line in their row');
  s.check(/flex-direction:\s*column/.test(R('.ctlrow.stack')), 'M12 .stack rows run in a column — label line, then the full-width control');

  /* ---------- one boot: panel groups (ES, then EN) ---------- */
  {
    const h = await boot({});
    const { win, doc } = h;
    const panel = await openBook(h, BOOK);

    /* ----- H: the panel head fits, both languages ----- */
    const headFit = (lang) => {
      const title = panel.querySelector('.ctltitle').textContent;
      const btn = panel.querySelector('#bkListen');
      const close = panel.querySelector('#ctlCloseBtn');
      s.check(!!btn && !!close, 'H0 (' + lang + ') the head holds Escuchar and its close');
      const tF = rem1(decl(R('.ctltitle'), 'font-size')), tLs = rem1(decl(R('.ctltitle'), 'letter-spacing'));
      const bF = rem1(decl(R('.btn'), 'font-size')), bLs = rem1(decl(R('.btn'), 'letter-spacing'));
      const gap = rem1(decl(R('.ctlhead'), 'gap'));
      const titleW = textW(title, tF, tLs, true);
      const btnW = textW(btn.textContent, bF, bLs, true) + padH2(decl(R('.ctlhead .btn'), 'padding')) + 2;
      const closeW = px1(decl(R('.ctlx'), 'width'));
      const sum = titleW + btnW + closeW + 2 * gap;
      for (const vw of [360, 540]) {
        s.check(sum <= panelInner(vw), 'H1 (' + lang + ', ' + vw + 'px) head fits: ' + Math.round(sum) + ' ≤ ' + panelInner(vw) + ' — "' + title + '" + "' + btn.textContent.trim() + '" + ✕');
      }
      s.check(!/…|\.\.\./.test(btn.textContent), 'H2 (' + lang + ') the Escuchar label carries no truncation mark');
      return { title, btn: btn.textContent.trim() };
    };
    const es = headFit('es');
    s.eq(es.title, 'Controles', 'H3 (es) the head title is the short house name');
    s.eq(es.btn, '▶ Escuchar', 'H4 (es) the button reads Escuchar, in full');

    /* ----- L1: the sleep segmented row, full width, full labels ----- */
    const sleepFit = (lang, chapterLabel) => {
      const row = panel.querySelector('[data-sleep]')?.closest('.ctlrow');
      s.check(!!row && row.classList.contains('stack'), 'L1 (' + lang + ') the sleep row is stacked — its steps own the full panel width');
      const segGap = rem1(decl(R('.seg6'), 'gap'));
      const bF = rem1(decl(R('.segbtn'), 'font-size')), bLs = rem1(decl(R('.segbtn'), 'letter-spacing'));
      const btnW = (panelInner(360) - 2 * segGap) / 3;
      const inner = btnW - padH2(decl(R('.segbtn'), 'padding')) - 2;
      panel.querySelectorAll('[data-sleep]').forEach(b => {
        const label = b.textContent;
        s.check(lines(label, bF, bLs, true, inner) <= 2, 'L2 (' + lang + ') sleep step "' + label + '" fits its pill in ≤2 lines (' + Math.round(textW(label, bF, bLs, true)) + ' ≤ ' + Math.round(2 * inner) + ')');
        const lw = label.split(/\s+/).map(w => textW(w, bF, bLs, true)).reduce((a, b) => Math.max(a, b), 0);
        s.check(lw <= inner, 'L3 (' + lang + ') no single word of "' + label + '" overflows its pill');
      });
      const chap = panel.querySelector('[data-sleep="chapter"]');
      s.eq(chap && chap.textContent, chapterLabel, 'L4 (' + lang + ') the chapter step reads "' + chapterLabel + '" — full meaning, no ellipsis');
    };
    sleepFit('es', 'Fin del cap.');

    /* ----- L2: the read-along switches show their whole names ----- */
    const raFit = (lang, wordLabel, sentLabel) => {
      const wBtn = panel.querySelector('[data-ratoggle="word"]');
      const sBtn = panel.querySelector('[data-ratoggle="sent"]');
      s.eq(wBtn && wBtn.textContent.trim(), wordLabel, 'L5 (' + lang + ') the word switch is named in full: "' + wordLabel + '"');
      s.eq(sBtn && sBtn.textContent.trim(), sentLabel, 'L6 (' + lang + ') the sentence switch is named in full: "' + sentLabel + '"');
      const lbl = panel.querySelector('[data-ratoggle]')?.closest('.ctlrow')?.querySelector('.ralabel');
      const lF = rem1(decl(R('.ralabel'), 'font-size')), lLs = rem1(decl(R('.ralabel'), 'letter-spacing'));
      const lblW = textW(lbl ? lbl.textContent : '', lF, lLs, true);
      const rowGap = rem1(decl(R('.ctlrow'), 'gap')), tgGap = rem1(decl(R('.ratoggles'), 'gap'));
      const togW = (panelInner(360) - lblW - rowGap - tgGap) / 2;
      const tF = rem1(decl(R('.ratoggle'), 'font-size')), tLs = rem1(decl(R('.ratoggle'), 'letter-spacing'));
      const avail = togW - padH2(decl(R('.ratoggle'), 'padding')) - 2 - rem1(decl(R('.ratoggle .swdot'), 'width')) - rem1(decl(R('.ratoggle'), 'gap'));
      for (const [btn, label] of [[wBtn, wordLabel], [sBtn, sentLabel]]) {
        s.check(lines(label, tF, tLs, true, avail) <= 3, 'L7 (' + lang + ') "' + label + '" wraps inside its switch in ≤3 lines');
        const lw = label.split(/\s+/).map(w => textW(w, tF, tLs, true)).reduce((a, b) => Math.max(a, b), 0);
        s.check(lw <= avail, 'L8 (' + lang + ') no single word of "' + label + '" is wider than its switch');
      }
    };
    raFit('es', 'Palabra por palabra', 'Por frases');

    /* ----- L3: the letter pills — five distinct, whole labels ----- */
    {
      const row = panel.querySelector('[data-cfs]')?.closest('.ctlrow');
      s.check(!!row && row.classList.contains('fontrow'), 'L9 the letter row is a .fontrow — its pills wrap to their own line');
      const pills = [...panel.querySelectorAll('[data-cfs]')];
      s.eq(JSON.stringify(pills.map(p => p.textContent)), JSON.stringify(['S', 'M', 'L', 'XL', 'XXL']), 'L10 five pills, five distinct whole labels');
      const segGap = rem1(decl(R('.seg5'), 'gap'));
      const bF = rem1(decl(R('.segbtn'), 'font-size')), bLs = rem1(decl(R('.segbtn'), 'letter-spacing'));
      const btnW = (panelInner(360) - 4 * segGap) / 5;
      const inner = btnW - padH2(decl(R('.segbtn'), 'padding')) - 2;
      for (const p of pills) {
        s.check(textW(p.textContent, bF, bLs, true) <= inner, 'L11 "' + p.textContent + '" fits its pill whole (' + Math.round(textW(p.textContent, bF, bLs, true)) + ' ≤ ' + Math.round(inner) + ')');
      }
      /* the row's first line: label + A−/A+ pair */
      const lbl = row.querySelector('.ralabel');
      const lF = rem1(decl(R('.ralabel'), 'font-size')), lLs = rem1(decl(R('.ralabel'), 'letter-spacing'));
      const pair = 2 * px1(decl(R('.fontctl button'), 'min-width')) + rem1(decl(R('.fontctl'), 'gap'));
      const firstLine = textW(lbl.textContent, lF, lLs, true) + pair + rem1(decl(R('.ctlrow'), 'gap'));
      s.check(firstLine <= panelInner(360), 'L12 the letter row\'s first line (label + A−/A+) fits: ' + Math.round(firstLine) + ' ≤ ' + panelInner(360));
    }

    /* ----- C: the chapter select — native, full row, full titles ----- */
    {
      const sel = panel.querySelector('#bkChap');
      s.eq(sel && sel.tagName, 'SELECT', 'C1 the chapter control is a native <select> — the platform picker shows full titles on open');
      s.eq(decl(R('.ctlpanel select'), 'width'), '100%', 'C2 the select takes its row\'s full width');
      s.eq(sel.parentElement.children.length, 1, 'C3 the select is the only child of its row — no sibling squeezes it');
      const book = JSON.parse(fs.readFileSync(path.join(SITE, 'la-torre.book.json'), 'utf8'));
      const titles = (book.chapters.es || []).map(c => c.title);
      s.eq(JSON.stringify([...sel.options].map(o => o.textContent)), JSON.stringify(titles), 'C4 every option carries its chapter\'s full title text');
    }

    /* ----- EN: the same fits in the other language ----- */
    doc.getElementById('langEn').click();
    await h.tick(250);
    const en = headFit('en');
    s.eq(en.title, 'Controls', 'H5 (en) the head title is the short house name');
    s.eq(en.btn, '▶ Listen', 'H6 (en) the button reads Listen, in full');
    sleepFit('en', 'End of ch.');
    raFit('en', 'Word by word', 'By sentence');
    doc.getElementById('langEs').click();
    await h.tick(250);
    h.dom.window.close();
  }

  /* ---------- P: the player's two rows ---------- */
  {
    const h = await boot({});
    const { win, doc } = h;
    const P29 = win.__p29Test;
    P29.play.start(BOOK, 0);
    await h.tick(150);
    const player = doc.getElementById('player');
    const seek = player.querySelector('.seekrow');
    const pill = player.querySelector('.pillrow');
    s.check(!!pill, 'P1 the pill row exists');
    for (const id of ['pRate', 'pFind', 'pSleep']) {
      s.check(!!pill.querySelector('#' + id), 'P2 #' + id + ' lives in the pill row');
      s.check(!seek.querySelector('#' + id), 'P3 #' + id + ' no longer rides the seek line');
    }
    for (const id of ['pCur', 'pBack30', 'pSeek', 'pFwd30', 'pDur']) {
      s.check(!!seek.querySelector('#' + id), 'P4 the seek line keeps #' + id);
    }
    s.check(win.getComputedStyle(pill).display !== 'none', 'P5 the pill row is displayed in FULL');
    P29.fold.set('mini'); P29.fold.render(); await h.tick(40);
    s.eq(win.getComputedStyle(pill).display, 'none', 'P6 MINI hides the pill row (the strip keeps its documented shape)');
    P29.fold.set('pill'); P29.fold.render(); await h.tick(40);
    s.eq(win.getComputedStyle(pill).display, 'none', 'P7 PILL hides the pill row');
    P29.fold.set('full'); P29.fold.render(); await h.tick(40);
    s.check(win.getComputedStyle(pill).display !== 'none', 'P8 FULL restores the pill row');

    /* the seek line: fixed children + a real slider remainder */
    const sF = rem1(decl(R('#player .seekrow'), 'font-size'));
    const gap = rem1(decl(R('#player .seekrow'), 'gap'));
    const kF = rem1(decl(R('#player .pbtn.skip'), 'font-size')), kLs = rem1(decl(R('#player .pbtn.skip'), 'letter-spacing'));
    const skipW = textW('⟲ 30', kF, kLs, true) + padH2(decl(R('#player .pbtn.skip'), 'padding')) + 2;
    const timeW = textW('24:05', sF, 0, false);
    const fixed = 2 * timeW + 2 * skipW + 4 * gap;
    for (const vw of [360, 540]) {
      const rest = playerInner(vw) - fixed;
      s.check(rest >= 90, 'P9 (' + vw + 'px) the seek line leaves the slider a real width: ' + Math.round(rest) + ' ≥ 90');
    }
    /* the pill row: greedy wrap — no line overflows, ever */
    const pillFit = (findLabel, sleepLabel, lang) => {
      const rF = rem1(decl(R('#player .pbtn.rate'), 'font-size')), rLs = rem1(decl(R('#player .pbtn.rate'), 'letter-spacing'));
      const fF = rem1(decl(R('#player .pbtn.find'), 'font-size')), fLs = rem1(decl(R('#player .pbtn.find'), 'letter-spacing'));
      const zF = rem1(decl(R('#player .pbtn.sleep'), 'font-size')), zLs = rem1(decl(R('#player .pbtn.sleep'), 'letter-spacing'));
      const rateW = textW('1.25×', rF, rLs, true) + padH2(decl(R('#player .pbtn.rate'), 'padding')) + 2;
      const findW = textW('⌖', fF, 0, true) + rem1(decl(R('#player .pbtn.find'), 'gap')) + textW(findLabel, fF, fLs, true) + padH2(decl(R('#player .pbtn.find'), 'padding')) + 2;
      const sleepW = textW(sleepLabel, zF, zLs, true) + padH2(decl(R('#player .pbtn.sleep'), 'padding')) + 2;
      const pgap = rem1(decl(R('#player .pillrow'), 'gap'));
      for (const vw of [360, 540]) {
        const inner = playerInner(vw);
        let lineW = 0, ok = true;
        for (const w of [rateW, findW, sleepW]) {
          if (w > inner) ok = false;
          const add = lineW === 0 ? w : w + pgap;
          if (lineW + add > inner) lineW = w; else lineW += add;
        }
        s.check(ok, 'P10 (' + lang + ', ' + vw + 'px) every pill fits the bar whole — speed ' + Math.round(rateW) + ', Find-me ' + Math.round(findW) + ', sleep ' + Math.round(sleepW) + ' vs ' + Math.round(inner));
      }
    };
    const findEs = doc.querySelector('#pFind [data-findlbl]').textContent;
    pillFit(findEs, '🌙 60 min', 'es');
    doc.getElementById('langEn').click();
    await h.tick(250);
    const findEn = doc.querySelector('#pFind [data-findlbl]').textContent;
    s.eq(findEn, 'Find me in the book', 'P11 (en) the Find-me label is the full English line');
    pillFit(findEn, '🌙 60 min', 'en');
    h.dom.window.close();
  }

  /* ---------- V: the trio (version read from version.json) ---------- */
  {
    const vj = JSON.parse(fs.readFileSync(path.join(SITE, 'version.json'), 'utf8'));
    const sw = fs.readFileSync(path.join(SITE, 'sw.js'), 'utf8');
    const camp = JSON.parse(fs.readFileSync(path.join(SITE, 'campaign.json'), 'utf8'));
    s.check(Number.isInteger(vj.shell) && vj.shell > 0, 'V1 version.json carries the shell number (v' + vj.shell + ')');
    s.check(new RegExp('const SHELL_VERSION=' + vj.shell + ';').test(src), 'V2 SHELL_VERSION matches version.json');
    s.check(sw.includes('liga-biblioteca-v' + vj.shell), 'V3 the SW cache matches version.json');
    s.eq(camp.changelog[0].v, vj.shell, 'V4 the changelog head matches the shell');
    s.check(Array.isArray(camp.changelog[0].notes.es) && Array.isArray(camp.changelog[0].notes.en)
      && camp.changelog[0].notes.es.length > 0 && camp.changelog[0].notes.en.length > 0
      && camp.changelog[0].notes.es.every(n => typeof n === 'string' && n.length > 20)
      && camp.changelog[0].notes.en.every(n => typeof n === 'string' && n.length > 20),
      'V5 the head entry carries real notes in both languages (structure pinned, wording never)')
  }

  const r = s.done();
  process.exit(r.fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
