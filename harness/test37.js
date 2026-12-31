'use strict';
/* Phase 37 suite — Route 5: the accessibility pass.
   Groups: C the contrast gate (ratios COMPUTED from the shipped
   CSS variables — the two :root blocks parsed as text, never
   hardcoded copies — for every enumerated text/component pairing
   in the light scheme, the dark scheme and the reader's Noche
   sheet) · F the two-tone focus ring (present in the CSS, and
   arithmetically ≥3:1 on every surface the tavern can put
   behind it) · A the ARIA wiring, live in the DOM (drawer heads'
   aria-expanded/controls, the switches' checked, the comfort
   pills' pressed, the mute's pressed, the transport names
   following the UI language) · M reduced motion (the media
   query covers the named transitions/animations) · T tap
   targets modelled from the shipped CSS against the 40px house
   standard · V the version trio.
   jsdom does no layout and paints nothing: like test34's widths
   and test36's stacking, the contrast and target groups are
   MODELS — the numbers are computed from the exact values the
   browser will use, which is what a contrast ratio is. Real
   eyes on a real phone in real daylight remain the parent's
   live fingerprint. */

const fs = require('fs');
const path = require('path');
const { boot, suite, readRepo } = require('./boot');
const ROOT = path.join(__dirname, '..');
const SITE = path.join(ROOT, 'docs'); /* Phase 49: the served tree */
const BOOK = 'la-torre-que-quiso-celebrar';

/* ---------- colour arithmetic (WCAG 2.x relative luminance) ---------- */
function lum(hex) {
  const c = hex.replace('#', '');
  const f = (i) => {
    const v = parseInt(c.substr(i, 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(0) + 0.7152 * f(2) + 0.0722 * f(4);
}
function ratio(a, b) {
  const l1 = lum(a), l2 = lum(b);
  const hi = Math.max(l1, l2), lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

/* ---------- the shipped CSS, parsed ---------- */
const html = readRepo('index.html').toString('utf8');
const cssRaw = (html.match(/<style>([\s\S]*?)<\/style>/) || [])[1] || '';
const css = cssRaw.replace(/\/\*[\s\S]*?\*\//g, '');

function varsOf(block) {
  const out = {};
  const re = /--([\w-]+)\s*:\s*([^;]+);/g;
  let m;
  while ((m = re.exec(block))) out[m[1]] = m[2].trim();
  return out;
}
/* The light scheme: the first :root block in the sheet. The dark
   scheme: the :root block inside the dark media query (its vars
   layer OVER the light ones, exactly as the cascade does). */
const lightBlock = (css.match(/:root\s*\{([\s\S]*?)\n\}/) || [])[1] || '';
const darkMedia = (css.match(/@media \(prefers-color-scheme: dark\)\s*\{([\s\S]*?)\n\}/) || [])[1] || '';
const darkBlock = (darkMedia.match(/:root\s*\{([\s\S]*?)\}/) || [])[1] || '';
const L = varsOf(lightBlock);
const D = Object.assign({}, L, varsOf(darkBlock));

function ruleColor(re, what) {
  const m = css.match(re);
  return m ? m[1] : null;
}

(async () => {
  const s = suite('test37');

  /* ---------- C: the contrast gate ---------- */
  {
    s.check(Object.keys(L).length >= 20 && Object.keys(varsOf(darkBlock)).length >= 10,
      'C0 both :root blocks parsed (' + Object.keys(L).length + ' light vars, ' + Object.keys(varsOf(darkBlock)).length + ' dark overrides)');

    let n = 0, worst = null;
    const pair = (label, fg, bg, min) => {
      n++;
      if (!fg || !bg || !/^#[0-9a-f]{6}$/i.test(fg) || !/^#[0-9a-f]{6}$/i.test(bg)) {
        s.check(false, 'C' + n + ' ' + label + ' — unresolvable colours (' + fg + ' on ' + bg + ')');
        return;
      }
      const r = ratio(fg, bg);
      if (!worst || r / min < worst.k) worst = { k: r / min, label, r, min };
      s.check(r >= min, 'C' + n + ' ' + label + ' = ' + r.toFixed(2) + ':1 (needs ' + min + ':1)');
    };
    const textOn = (T, tn, fgName, surfaces) => surfaces.forEach(bg =>
      pair(tn + ' ' + fgName + ' text on ' + bg, T[fgName], T[bg], 4.5));

    /* the light scheme's parchment world */
    const lightSurfaces = ['bg', 'surface', 'surface2', 'page', 'page2'];
    textOn(L, 'light', 'ink', lightSurfaces);
    textOn(L, 'light', 'muted', lightSurfaces);
    textOn(L, 'light', 'accent', lightSurfaces);
    textOn(L, 'light', 'gold-text', lightSurfaces);
    pair('light chip border / state dot: gold on surface', L.gold, L.surface, 3);
    pair('light accent-ink on accent (chosen pills)', L['accent-ink'], L.accent, 4.5);
    pair('light #2a1607 on gold (language toggle, chosen)', '#2a1607', L.gold, 4.5);
    pair('light #2a1607 on gold-hi (chosen tab, play)', '#2a1607', L['gold-hi'], 4.5);
    pair('light #241610 on gold (mail badge)', '#241610', L.gold, 4.5);
    pair('light #170d06 on gold (first-visit check)', '#170d06', L.gold, 4.5);
    pair('light #2a1a12 on #b98a2e (roadmap done pill, dark stop)', '#2a1a12', '#b98a2e', 4.5);
    pair('light #2a1a12 on gold-hi (roadmap done pill, light stop)', '#2a1a12', L['gold-hi'], 4.5);
    pair('light page-ink on page', L['page-ink'], L.page, 4.5);
    pair('light page-ink on page2', L['page-ink'], L.page2, 4.5);
    pair('light page-accent drop cap on page (large)', L['page-accent'], L.page, 3);
    pair('light page-muted on page', L['page-muted'], L.page, 4.5);
    pair('light page-muted on page2', L['page-muted'], L.page2, 4.5);
    pair('light page-gold ribbon on page', L['page-gold'], L.page, 3);
    pair('light page-gold ribbon on page2', L['page-gold'], L.page2, 3);
    pair('light danger on surface', L.danger, L.surface, 4.5);
    pair('light danger on surface2', L.danger, L.surface2, 4.5);
    ['surface', 'surface2', 'bg'].forEach(bg =>
      pair('light input boundary: border on ' + bg, L.border, L[bg], 3));

    /* the wood chrome — the same walnut in both schemes */
    const woodStops = (T) => [T.wood, T.wood2, T['wood-hi']];
    woodStops(L).forEach((w, i) => {
      pair('light wood-ink on wood stop ' + i, L['wood-ink'], w, 4.5);
      pair('light wood-muted on wood stop ' + i, L['wood-muted'], w, 4.5);
      pair('light gold-hi on wood stop ' + i, L['gold-hi'], w, 4.5);
      pair('light #f2cf7e on wood stop ' + i, '#f2cf7e', w, 4.5);
      pair('light #e6c887 (account hint) on wood stop ' + i, '#e6c887', w, 4.5);
    });
    pair('light brand #ecd27a on wood-hi', '#ecd27a', L['wood-hi'], 4.5);
    pair('light muted-speaker #e0a08e on wood-hi (component)', '#e0a08e', L['wood-hi'], 3);
    pair('light dm error #ffb59d on wood', '#ffb59d', L.wood, 4.5);

    /* the dark scheme */
    const darkSurfaces = ['bg', 'surface', 'surface2'];
    textOn(D, 'dark', 'ink', darkSurfaces);
    textOn(D, 'dark', 'muted', darkSurfaces);
    textOn(D, 'dark', 'accent', darkSurfaces);
    textOn(D, 'dark', 'gold-text', darkSurfaces);
    textOn(D, 'dark', 'danger', darkSurfaces);
    pair('dark accent-ink on accent', D['accent-ink'], D.accent, 4.5);
    ['surface', 'surface2', 'bg'].forEach(bg =>
      pair('dark input boundary: border on ' + bg, D.border, D[bg], 3));
    woodStops(D).forEach((w, i) => {
      pair('dark wood-ink on wood stop ' + i, D['wood-ink'], w, 4.5);
      pair('dark wood-muted on wood stop ' + i, D['wood-muted'], w, 4.5);
      pair('dark gold-hi on wood stop ' + i, D['gold-hi'], w, 4.5);
    });
    /* the sheet stays parchment in the dark scheme — its own
       tones must still read there (the drop-cap trap) */
    pair('dark-scheme page-ink on page', D['page-ink'], D.page, 4.5);
    pair('dark-scheme page-accent drop cap on page (large)', D['page-accent'], D.page, 3);
    pair('dark-scheme page-muted on page2', D['page-muted'], D.page2, 4.5);
    pair('dark-scheme page-gold ribbon on page2', D['page-gold'], D.page2, 3);

    /* the reader's Noche sheet (a class, both schemes) */
    const nightBg = ruleColor(/\.chapter-body\.night\{background:linear-gradient\(180deg,(#[0-9a-f]{6}),(#[0-9a-f]{6})\)/, 'night bg');
    const nightBg2 = (css.match(/\.chapter-body\.night\{background:linear-gradient\(180deg,#[0-9a-f]{6},(#[0-9a-f]{6})\)/) || [])[1];
    const nightInk = ruleColor(/\.chapter-body\.night\{[^}]*color:(#[0-9a-f]{6})/, 'night ink');
    pair('noche ink on night top', nightInk, nightBg, 4.5);
    pair('noche ink on night bottom', nightInk, nightBg2, 4.5);
    pair('noche epigraph #c2a87e on night bottom', '#c2a87e', nightBg2, 4.5);
    pair('noche drop cap gold-hi (light value) on night bottom (large)', L['gold-hi'], nightBg2, 3);
    pair('noche drop cap gold-hi (dark value) on night bottom (large)', D['gold-hi'], nightBg2, 3);

    /* the scoped fixes ride the values the gate just proved */
    s.check(/\.chip\{[^}]*color:var\(--gold-text\)/.test(css), 'C-scope the status chip wears the text-grade gold');
    s.check(/\.ctlsechead \.ctlchev\{[^}]*color:var\(--gold-text\)/.test(css), 'C-scope the drawer chevron wears the text-grade gold');
    s.check(/\.recap-exp summary::after\{[^}]*color:var\(--gold-text\)/.test(css), 'C-scope the recap arrow wears the text-grade gold');
    s.check(/\.analysis summary::after\{[^}]*color:var\(--gold-text\)/.test(css), 'C-scope the analysis arrow wears the text-grade gold');
    s.check(/\.epigraph\{[^}]*color:var\(--page-muted\)/.test(css), 'C-scope the epigraph takes the page muted');
    s.check(/\.board-attr\{[^}]*color:var\(--page-muted\)/.test(css), 'C-scope the board attribution takes the page muted');
    s.check(/\.dlerr\{[^}]*color:var\(--danger\)/.test(css), 'C-scope the download error takes the danger token');
    s.check(/\.newsarchive \.newslist\{color:var\(--wood-ink\)\}/.test(css), 'C-scope the archive list takes the wood ink (was --ink on wood, 1.12:1)');
    s.check(/\.newsarchive \.newsver\{color:#f2cf7e\}/.test(css), 'C-scope the archive version takes the candle tan');
    s.check(/\.newsarchive \.newsdate\{color:var\(--wood-muted\)\}/.test(css), 'C-scope the archive date takes the wood muted');
    s.check(/\.acct \.ahint\{color:#e6c887\}/.test(css), 'C-scope the account hint takes the candlelit tan on wood');
    s.check(/\.corner \.dshare\{color:var\(--wood-muted\)\}/.test(css), 'C-scope the corner share label takes the wood muted');
    s.check(/\.chapter-body > p:first-of-type::first-letter\{[^}]*color:var\(--page-accent\)/.test(css), 'C-scope the drop cap takes the page accent');
    s.check(/\.bmrib\{[^}]*color:var\(--page-gold\)/.test(css) && /\.bmrib\.on svg path\{fill:var\(--page-gold\)\}/.test(css),
      'C-scope the bookmark ribbon takes the page gold, at rest and filled');
    if (worst) s.check(true, 'C-gate tightest passing pair: ' + worst.label + ' at ' + worst.r.toFixed(2) + ':1 against a ' + worst.min + ':1 floor');
  }

  /* ---------- F: the focus ring ---------- */
  {
    const m = css.match(/:focus-visible\{([^}]*)\}/);
    s.check(!!m, 'F1 a :focus-visible rule exists');
    const body = m ? m[1] : '';
    s.check(/box-shadow:0 0 0 2px var\(--focus-a\),0 0 0 5px var\(--focus-b\)/.test(body),
      'F2 the ring is the two bands (pale inside, bronze out)');
    s.check(/outline:2px solid transparent/.test(body),
      'F3 a transparent outline rides along for forced-colors mode');
    const surfaces = [L.bg, L.surface, L.surface2, L.page, L.page2,
      D.bg, D.surface, D.surface2,
      L.wood, L.wood2, L['wood-hi'], D.wood, D.wood2, D['wood-hi'],
      L.gold, L['gold-hi'], D.gold, D['gold-hi'], '#b98a2e',
      D.accent, L.accent, '#2b1a10', '#1d110a', '#43301c'];
    let minK = 1e9, minWhere = '';
    surfaces.forEach(sf => {
      const k = Math.max(ratio(L['focus-a'], sf), ratio(L['focus-b'], sf));
      if (k < minK) { minK = k; minWhere = sf; }
    });
    s.check(minK >= 3, 'F4 on every one of ' + surfaces.length + ' surfaces at least one band clears 3:1 (tightest ' + minK.toFixed(2) + ':1 on ' + minWhere + ')');
    s.check(ratio(L['focus-a'], L['focus-b']) >= 3,
      'F5 the two bands clear 3:1 against each other (' + ratio(L['focus-a'], L['focus-b']).toFixed(2) + ':1)');
  }

  /* ---------- A: the ARIA wiring, live ---------- */
  {
    const h = await boot({});
    const { win, doc } = h;
    s.check(doc.getElementById('pSeek').getAttribute('aria-label') === 'Posición',
      'A1 the seek slider has a name (Posición)');
    s.eq(doc.getElementById('pPlay').getAttribute('aria-label'), 'Reproducir', 'A2 the play button names what it does');
    s.eq(doc.getElementById('pPrev').getAttribute('aria-label'), 'Anterior', 'A3 previous has its Spanish name at home');
    s.eq(doc.getElementById('muteBtn').getAttribute('aria-pressed'), 'false', 'A4 the mute button carries an honest pressed state');

    win.goTab('libro');
    await h.tick(150);
    const btn = doc.querySelector('button[data-act="read"][data-id="' + BOOK + '"]');
    if (btn) btn.click();
    await h.tick(250);
    const orb = doc.getElementById('ctlOrb');
    if (orb && doc.getElementById('ctlPanel').hidden) orb.click();
    await h.tick(150);
    const panel = doc.getElementById('ctlPanel');
    s.check(!!panel && !panel.hidden, 'A5 the orb panel opens');

    const heads = [...panel.querySelectorAll('[data-ctlsec-btn]')];
    s.eq(heads.length, 4, 'A6 four drawer heads');
    s.check(heads.every(x => x.tagName === 'BUTTON'), 'A7 the drawer heads are real buttons');
    s.check(heads.every(x => {
      const body = doc.getElementById(x.getAttribute('aria-controls') || '');
      return !!body && body.classList.contains('ctlsecbody');
    }), 'A8 every head names its body through aria-controls, and the body exists');
    s.check(heads.every(x => {
      const sec = x.closest('[data-ctlsec]');
      const open = !sec.classList.contains('closed');
      return (x.getAttribute('aria-expanded') === 'true') === open;
    }), 'A9 aria-expanded agrees with the rendered fold on all four heads');
    const first = heads[0];
    const wasOpen = first.getAttribute('aria-expanded') === 'true';
    first.click();
    await h.tick(30);
    s.check((first.getAttribute('aria-expanded') === 'true') !== wasOpen,
      'A10 tapping a head flips its aria-expanded with its fold');

    const sw = panel.querySelector('[data-ratoggle="word"]');
    s.check(sw && sw.getAttribute('role') === 'switch' && (sw.getAttribute('aria-checked') === 'true' || sw.getAttribute('aria-checked') === 'false'),
      'A11 the read-along toggle is a switch with a checked state');
    const swBefore = sw.getAttribute('aria-checked');
    sw.click();
    await h.tick(30);
    s.check(sw.getAttribute('aria-checked') !== swBefore, 'A12 the switch state follows the tap');

    const groups = ['data-cfont', 'data-clh', 'data-ctheme'];
    let gOk = true, gNames = true;
    for (const g of groups) {
      const pills = [...panel.querySelectorAll('[' + g + ']')];
      if (!pills.length) { gOk = false; break; }
      if (pills.some(p => p.getAttribute('aria-pressed') === null)) gOk = false;
      if (pills.filter(p => p.getAttribute('aria-pressed') === 'true').length !== 1) gOk = false;
      const lbl = pills[0].closest('[role="group"]').getAttribute('aria-label') || '';
      if (!lbl || lbl === 'Lectura') gNames = false;
    }
    s.check(gOk, 'A13 the comfort pills each carry aria-pressed, exactly one pressed per group');
    s.check(gNames, 'A14 the comfort groups carry their own names (typeface / spacing / theme), not one shared word');
    const dys = panel.querySelector('[data-cfont="dys"]');
    if (dys) { dys.click(); await h.tick(30); }
    s.check(dys && dys.getAttribute('aria-pressed') === 'true' &&
      panel.querySelectorAll('[data-cfont][aria-pressed="true"]').length === 1,
      'A15 choosing a typeface moves the pressed state with it');

    const mb = doc.getElementById('muteBtn');
    mb.click();
    await h.tick(30);
    s.eq(mb.getAttribute('aria-pressed'), 'true', 'A16 muting presses the mute button');
    mb.click();
    await h.tick(30);

    win.setLang('en');
    await h.tick(60);
    s.eq(doc.getElementById('pPlay').getAttribute('aria-label'), 'Play', 'A17 the play name follows the language');
    s.eq(doc.getElementById('pPrev').getAttribute('aria-label'), 'Previous', 'A18 previous follows the language');
    s.eq(doc.getElementById('pSeek').getAttribute('aria-label'), 'Position', 'A19 the seek name follows the language');
    s.eq(doc.getElementById('mainMenu').getAttribute('aria-label'), 'Menu', 'A20 the nav name follows the language');
    s.eq(doc.getElementById('langToggle').getAttribute('aria-label'), 'Language', 'A21 the language group names itself in kind');
    s.eq(doc.getElementById('ltSheetSec').getAttribute('aria-label'), 'Listen together', 'A22 the LT sheet names itself in the UI language');
    win.setLang('es');
    await h.tick(60);
  }

  /* ---------- M: reduced motion ---------- */
  {
    const i = css.indexOf('@media (prefers-reduced-motion: reduce)');
    s.check(i >= 0, 'M1 the reduced-motion media query exists');
    const block = i >= 0 ? css.slice(i) : '';
    s.check(/html\{scroll-behavior:auto\}/.test(block), 'M2 smooth scrolling stands down');
    ['.ctlsecbody', '#player', '.topwrap', 'nav\\.menu', '\\.ltsheet', '.chapter-body \\.rw', '#progress', '.wcard', '#lightbox'].forEach(sel => {
      s.check(new RegExp(sel + '[^}]*transition:none|transition:none[^}]*' + sel).test(block) ||
        new RegExp(sel + '[,{]').test(block) && /transition:none/.test(block),
        'M- the stillness covers ' + sel.replace(/\\/g, ''));
    });
    s.check(/animation:none/.test(block), 'M3 the decorative pulses are stilled');
    s.check(/#app\.vin/.test(block) && /\.bm-pulse/.test(block), 'M4 the view fade and the landing pulse are named in the stillness');
    s.check(/tavReduced/.test(html), 'M5 the tavern canvas keeps its own reduced-motion path (JS) beside the CSS one');
  }

  /* ---------- T: tap targets, modelled from the shipped CSS ---------- */
  {
    const decl = (re) => { const m = css.match(re); return m ? m[1] : ''; };
    const px = (body, prop) => { const m = body.match(new RegExp(prop + ':(\\d+)px')); return m ? +m[1] : null; };
    const targets = [
      ['panel close (.ctlx)', /\.ctlx\{([^}]*)\}/, ['width', 'height']],
      ['card close (.wx)', /\.wx\{([^}]*)\}/, ['width', 'height']],
      ['font A−/A+ (.fontctl button)', /\.fontctl button\{([^}]*)\}/, ['min-height']],
      ['read-along switch (.ratoggle)', /\.ratoggle\{([^}]*)\}/, ['min-height']],
      ['segmented pill (.segbtn)', /\.segbtn\{([^}]*)\}/, ['min-height']],
      ['speed pill (#player .pbtn.rate)', /#player \.pbtn\.rate\{([^}]*)\}/, ['height']],
      ['skip pill (#player .pbtn.skip)', /#player \.pbtn\.skip\{([^}]*)\}/, ['height']],
      ['sleep pill (#player .pbtn.sleep)', /#player \.pbtn\.sleep\{([^}]*)\}/, ['height']],
      ['LT line button (#player .ltbtn)', /#player \.ltbtn\{([^}]*)\}/, ['height']],
      ['mini transport (#player.mini .pbtn)', /#player\.mini \.pbtn\{([^}]*)\}/, ['width', 'height']],
      ['mini skips (#player.mini .pbtn.skipm)', /#player\.mini \.pbtn\.skipm\{([^}]*)\}/, ['width', 'height']],
      ['tab (.mnav)', /\.mnav\{([^}]*)\}/, ['min-height']],
      ['bookmark ribbon (.bmrib)', /\.bmrib\{([^}]*)\}/, ['width', 'height']],
      ['strip close (.fvx)', /\.fvx\{([^}]*)\}/, ['min-width', 'min-height']],
      ['drawer head (.ctlsechead)', /\.ctlsechead\{([^}]*)\}/, ['min-height']],
      ['orb (#readerCtl .orb)', /#readerCtl \.orb\{([^}]*)\}/, ['width', 'height']],
      ['transport (.pbtn)', /^\.pbtn\{([^}]*)\}/m, ['width', 'height']],
      ['play (.pbtn.main)', /\.pbtn\.main\{([^}]*)\}/, ['width', 'height']],
    ];
    targets.forEach(([label, re, props], i) => {
      const body = decl(re);
      const vals = props.map(p => px(body, p));
      s.check(!!body && vals.every(v => v !== null && v >= 40),
        'T' + (i + 1) + ' ' + label + ' stands at ' + vals.join('×') + 'px (house floor 40px)');
    });
  }

  /* ---------- V: the trio (version read from version.json) ---------- */
  {
    const vj = JSON.parse(fs.readFileSync(path.join(SITE, 'version.json'), 'utf8'));
    s.check(Number.isInteger(vj.shell) && vj.shell > 0, 'V1 version.json carries the shell number (v' + vj.shell + ')');
    s.check(new RegExp('const SHELL_VERSION=' + vj.shell + ';').test(html), 'V2 SHELL_VERSION matches version.json');
    const sw = fs.readFileSync(path.join(SITE, 'sw.js'), 'utf8');
    s.check(sw.includes('liga-biblioteca-v' + vj.shell), 'V3 the SW cache matches version.json');
    const camp = JSON.parse(fs.readFileSync(path.join(SITE, 'campaign.json'), 'utf8'));
    s.eq(camp.changelog[0].v, vj.shell, 'V4 the changelog head matches the shell');
    s.check(Array.isArray(camp.changelog[0].notes.es) && Array.isArray(camp.changelog[0].notes.en)
      && camp.changelog[0].notes.es.length > 0 && camp.changelog[0].notes.en.length > 0
      && camp.changelog[0].notes.es.every(n => typeof n === 'string' && n.length > 20)
      && camp.changelog[0].notes.en.every(n => typeof n === 'string' && n.length > 20),
      'V5 the head entry carries real notes in both languages (structure pinned, wording never)')
  }

  const r = s.done();
  if (typeof process !== 'undefined') process.exit(r.fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
