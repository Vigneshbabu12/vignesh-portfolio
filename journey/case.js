/* ═══ Behind the gateway: one case study ═══
   The words and pictures are not kept here. They live in the classic site's
   <template class="cs-tpl"> blocks (../classic.html), so there is one copy of every
   case study. This file fetches that page, lifts the template for ?p=<key>, and
   lays it out as a room (the hero), five chapters of field notes, and the next
   gateway at the bottom. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const pad = n => String(n).padStart(2, '0');
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

  const KEYS = ['kanakku', 'ringsizer', 'radius', 'subscription', 'bugtracker'];   // the order of the gateways
  const q = new URLSearchParams(location.search).get('p');
  const key = KEYS.includes(q) ? q : KEYS[0], gate = KEYS.indexOf(key) + 1;

  /* Five chapters. Each one starts at the section whose label is named here and
     runs until the next chapter's first section. */
  const NAMES = ['Start', 'Discover', 'Define', 'Design', 'Deliver'];
  const SUBS = ['Where it began, and what was broken', 'What I heard from the people doing the work', 'Turning the mess into a brief',
    'From paper sketches to the finished screens', 'Building it, testing it, and what came of it'];
  const REST = ['Where this started', 'What I heard', 'Reframing the brief', 'Process', 'How it works'];
  const STARTS = {
    kanakku: ['Where this started', 'What I heard', 'How might we', 'Process', 'Building it prompt-first'],
    ringsizer: REST, radius: REST, subscription: REST, bugtracker: REST
  };
  // where the last chapter is the finished screens rather than the build
  const SUBS_REST = [...SUBS.slice(0, 3), 'From paper sketches to a design system', 'The finished screens, and what came of them'];
  // how the hero shows the work: a browser window, a plain picture, or a hand of phones
  const COVER = { kanakku: 'web', ringsizer: 'square', radius: 'card', subscription: 'phones', bugtracker: 'web' };
  // any other case study: the first label that reads like the chapter
  const GUESS = [/./, /heard|research|insight|pain|who i/i, /how might|refram|principle|architecture|flow/i, /process|sketch|wirefram|structure|decision|design/i, /build|validat|test|outcome|impact|result|learn|next/i];
  // beside a gateway the two halves of a name should weigh the same, so the long ones are cut short
  const SHORT = { kanakku: ['Fee', 'App'], subscription: ['Sub', 'App'], bugtracker: ['Bug', 'Track'] };
  // the forest's own colour where it differs from the classic site's accent (gates 01 and 02 were too close)
  const TINT = { kanakku: '#1778cc' };
  const WIDE = '.cs-shot,.cs-sketch,.cs-journey-wrap,.cs-steps,.cs-quote,.cs-gallery,.cs-webgrid,.cs-phones,.cs-how';

  const top = $('#top'), chapters = $('#chapters'), pill = $('.pill', chapters), bar = $('#bar'), veil = $('#veil');
  const hero = $('#hero'), paper = $('#paper'), next = $('#next');
  $('#back').href = '../#gate-' + gate;

  fetch('../classic.html').then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }).then(html => {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const tpls = KEYS.map(k => $(`template.cs-tpl[data-case="${k}"]`, doc));
    if (!tpls[gate - 1]) throw new Error('no case study: ' + key);
    build(tpls[gate - 1], tpls);
  }).catch(err => {
    console.error(err);
    paper.innerHTML = `<div class="wrap"><p class="oops">This case study could not be loaded. It is also on the <a href="../classic.html#case/${key}">classic site</a>.</p></div>`;
    reveal();
  });

  /* ───────── build ───────── */
  let chEls = [], tabs = [], secEls = [], sideCh = [], sideSec = [], sideBar = null, sidePct = null;
  function build(tpl, tpls) {
    const art = document.importNode(tpl.content, true);
    $$('img', art).forEach(im => { const s = im.getAttribute('src'); if (s && !/^(https?:|data:|\/)/.test(s)) im.setAttribute('src', '../' + s); im.decoding = 'async'; });
    const text = s => ($(s, art)?.textContent || '').trim();
    const title = text('.cs-title'), words = title.split(' ');
    const read = text('.cs-read').replace(/^·\s*/, '');
    const cat = text('.cs-eyebrow').replace(/·\s*\d+ min read/i, '').replace(/case study\s*·\s*/i, '').trim();
    document.title = `${title} — case study · Vignesh B`;
    $('meta[name=theme-color]').content = TINT[key] || tpl.dataset.accent;

    // the room
    $('#heroNo').innerHTML = `<b>Gateway ${pad(gate)} / 05</b><span>Case study</span><span>${esc(cat)}</span><span>${esc(read)}</span>`;
    $('#title').innerHTML = `<span>${esc(words[0])}</span>${words.length > 1 ? `<span>${esc(words.slice(1).join(' '))}</span>` : ''}`;
    $('#lead').textContent = text('.cs-lead');
    const kind = COVER[key] || 'card', thumb = '../' + tpl.dataset.thumb, coverEl = $('#cover');
    const shot = `<img src="${thumb}" alt="${esc(title)} — cover" decoding="async" fetchpriority="high">`;
    coverEl.classList.add('is-' + kind);
    if (kind === 'web') coverEl.innerHTML = `<div class="frame"><div class="fbar"><i></i><i></i><i></i><span></span></div>${shot}</div>`;
    else if (kind === 'phones') {                                    // the cover screen in the middle, two of its neighbours behind it
      const all = $$('.cs-phone img', art), me = all.find(im => im.getAttribute('src') === thumb);
      const near = (me ? $$('.cs-phone img', me.closest('.cs-phones') || art) : all).filter(im => im !== me).slice(0, 2);
      const ph = (im, cls) => im ? `<div class="ph ${cls}"><img src="${im.getAttribute('src')}" alt="${esc(im.alt)}" decoding="async"></div>` : '';
      coverEl.innerHTML = `<div class="hand">${ph(near[0], 'l')}<div class="ph m">${shot}</div>${ph(near[1], 'r')}</div>`;
    } else coverEl.innerHTML = `<div class="frame plain">${shot}</div>`;

    // field notes: the facts, the short version, then the chapters
    const wrap = document.createElement('div'); wrap.className = 'book';
    const pages = document.createElement('div'); pages.className = 'pages';
    const intro = document.createElement('section'); intro.className = 'sheet'; intro.innerHTML = '<div class="rings" aria-hidden="true"></div>'; pages.append(intro);
    const meta = document.createElement('dl'); meta.className = 'facts';
    meta.innerHTML = $$('.cs-chip', art).map(c => `<div><dt>${esc($('.mono', c).textContent)}</dt><dd>${esc($('b', c).textContent)}</dd></div>`).join('');
    intro.append(meta);
    const tl = $$('.cs-tldr li', art);
    if (tl.length) {
      const g = document.createElement('section'); g.className = 'glance'; g.setAttribute('aria-label', 'In short');
      g.innerHTML = `<p class="kick">In short</p><div class="glance-grid">${tl.map((li, i) => `<div><i>${['Problem', 'Approach', 'Outcome'][i] || ''}</i><p>${li.innerHTML}</p></div>`).join('')}</div>`;
      intro.append(g);
    }

    const secs = $$('.cs-sec', art).filter(s => $(':scope > .cs-label', s));
    const labels = secs.map(s => $(':scope > .cs-label', s).textContent.trim());
    let starts = (STARTS[key] || []).map(l => labels.indexOf(l));
    if (starts.length !== 5 || starts.some(i => i < 0)) {             // not mapped by hand: find each chapter's first section
      starts = [0]; for (let c = 1; c < 5; c++) { const from = starts[c - 1] + 1, i = labels.findIndex((l, j) => j >= from && GUESS[c].test(l)); starts.push(i < 0 ? labels.length : i); }
    }
    chEls = [];
    NAMES.forEach((name, c) => {
      const a = starts[c], b = c < 4 ? starts[c + 1] : secs.length; if (a >= b) return;
      const ch = document.createElement('section'); ch.className = 'chapter sheet'; ch.id = 'ch-' + (c + 1); ch.dataset.name = name; ch.dataset.a = a; ch.dataset.b = b;
      ch.innerHTML = `<div class="rings" aria-hidden="true"></div><header class="ch-head"><p class="ch-no">Chapter ${pad(c + 1)}</p><h2>${name}</h2><p class="ch-sub">${(key === 'kanakku' ? SUBS : SUBS_REST)[c]}</p>
        <ol class="ch-index">${labels.slice(a, b).map((l, j) => `<li><a href="#s-${a + j + 1}"><i>${pad(a + j + 1)}</i>${esc(l)}</a></li>`).join('')}</ol></header>`;
      for (let i = a; i < b; i++) {
        const s = secs[i]; s.className = 'sec'; s.id = 's-' + (i + 1);
        const lab = $(':scope > .cs-label', s); lab.className = 'sec-label'; lab.innerHTML = `<i>${pad(i + 1)}</i><span>${esc(labels[i])}</span>`;
        [...s.children].forEach(el => { if (el.matches(WIDE)) el.classList.add('wide'); });
        ch.append(s);
      }
      pages.append(ch); chEls.push(ch);
    });

    const foot = $('.cs-foot', art);
    if (foot && $('a', foot)) {
      const o = document.createElement('section'); o.className = 'outro';
      o.innerHTML = `<p class="kick">See it for yourself</p><div class="outro-links">${$$('a', foot).map((a, i) => `<a class="${i ? 'ghost' : ''}" href="${a.href}" target="_blank" rel="noopener">${esc(a.textContent.trim())}</a>`).join('')}</div>`;
      pages.append(o);
    }
    // the contents, on their own panel beside the notepad
    const side = document.createElement('aside'); side.className = 'side'; side.setAttribute('aria-label', 'Contents');
    side.innerHTML = `<p class="side-k">Gateway ${pad(gate)} / 05</p><p class="side-t">${esc(title)}</p><ol class="side-ch">${chEls.map(ch => {
      const a = +ch.dataset.a, b = +ch.dataset.b;
      return `<li><a href="#${ch.id}"><i>${pad(+ch.id.slice(3))}</i>${ch.dataset.name}</a><ol>${labels.slice(a, b).map((l, k) => `<li><a href="#s-${a + k + 1}">${esc(l)}</a></li>`).join('')}</ol></li>`;
    }).join('')}</ol><p class="side-r"><i><b></b></i><span>0% read</span></p>`;
    wrap.append(side, pages); paper.append(wrap);
    secEls = $$('.sec', pages); sideCh = $$('.side-ch > li', side); sideSec = $$('.side-ch ol a', side); sideBar = $('.side-r b', side); sidePct = $('.side-r span', side);

    // chapter tabs
    tabs = chEls.map((ch, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<i>${ch.id.slice(3).padStart(2, '0')}</i><span>${ch.dataset.name}</span>`;
      b.setAttribute('aria-label', 'Chapter ' + ch.dataset.name);
      b.addEventListener('click', () => go(ch)); chapters.append(b); return b;
    });

    // the gateways along the rest of the walk: the next one first, the arrows turn to the others
    const stop = i => { const t = tpls[i], full = ($('.cs-title', t.content)?.textContent || '').trim(); return { no: i + 1, c: TINT[KEYS[i]] || t.dataset.accent, full, w: SHORT[KEYS[i]] || splitName(full), href: '../#to-' + (i + 1) }; };
    const idx = KEYS.map((k, i) => i).filter(i => tpls[i] && i !== gate - 1);
    const stops = [...idx.filter(i => i > gate - 1).map(stop), ...idx.filter(i => i < gate - 1).map(stop)];
    stops.forEach(o => { if (!o.castle) new Image().src = `img/gate-${pad(o.no)}.webp`; });
    const g = $('#nGate'), lab = $('#nLabel'), kick = $('#nKicker'), cta = $('#nCta');
    cta.innerHTML = `<a href="../"><b></b> <span aria-hidden="true">→</span></a><a class="ghost" href="../#gate-${gate}">Back to Gate ${pad(gate)}</a>`;
    let cur = 0, busy = 0;
    const put = () => {
      const o = stops[cur], name = o.full || o.w.join(' ').trim();
      next.style.setProperty('--n', o.c);
      kick.innerHTML = `<b>The walk goes on</b><span>${o.castle ? 'One last stop: the castle' : `Gateway ${pad(o.no)} / 05`}</span>`;
      nA.textContent = o.w[0]; nB.textContent = o.w[1];
      g.href = o.href; g.setAttribute('aria-label', o.castle ? 'Walk on to the castle' : `Walk on to gateway ${pad(o.no)}: ${name}`);
      lab.hidden = !!o.castle; if (!o.castle) lab.src = `img/gate-${pad(o.no)}.webp`;
      const go = $('a', cta); go.href = o.href; $('b', go).textContent = o.castle ? 'Walk on to the castle' : `Walk on to Gate ${pad(o.no)}`;
      fit();
    };
    const turn = d => {
      cur = (cur + d + stops.length) % stops.length;
      if (REDUCED) { put(); return; }
      clearTimeout(busy); next.style.setProperty('--dir', d); next.classList.add('swap');
      busy = setTimeout(() => { put(); next.style.setProperty('--dir', -d); void next.offsetWidth; next.classList.remove('swap'); }, 200);
    };
    put();
    $('#nPrev').addEventListener('click', () => turn(-1)); $('#nNext').addEventListener('click', () => turn(1));
    addEventListener('keydown', e => {                                // ← → while the gateway is on screen
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' || !lb.hidden || e.metaKey || e.ctrlKey || e.altKey) return;
      if (next.getBoundingClientRect().top < innerHeight * .5) turn(e.key === 'ArrowLeft' ? -1 : 1);
    });
    let sx = null, sy = 0;                                            // and a sideways swipe on a phone
    next.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    next.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null; if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) turn(dx < 0 ? 1 : -1); }, { passive: true });

    wire(); reveal();
    if (/^#(s|ch)-\d+$/.test(location.hash)) { const el = $(location.hash); if (el) requestAnimationFrame(() => go(el, true)); }
  }
  const splitName = t => { const w = t.split(' '); return w.length > 1 ? [w[0], w.slice(1).join(' ')] : [t, '']; };

  /* ───────── behaviour ───────── */
  const off = () => top.offsetHeight + 18;
  function go(el, instant) { window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - off(), behavior: instant || REDUCED ? 'auto' : 'smooth' }); }

  function wire() {
    document.addEventListener('click', e => {
      const out = e.target.closest('a[href="../"],a[href^="../#"]');               // back into the forest: fade to its arrival colour first
      if (out && !REDUCED && !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
        e.preventDefault(); const d = document.documentElement;
        d.style.setProperty('--leave', /#gate-/.test(out.getAttribute('href')) ? getComputedStyle(d).getPropertyValue('--c') : '#fff6ea');
        d.classList.add('leave'); setTimeout(() => { location.href = out.href; }, 270); return;
      }
      const a = e.target.closest('a[href^="#s-"],a[href^="#ch-"]');
      if (a) { const el = $(a.getAttribute('href')); if (el) { e.preventDefault(); go(el); history.replaceState(null, '', a.getAttribute('href')); } return; }
      const im = e.target.closest('.cs-shot img,.hero-cover img,.cs-gallery img,.cs-webgrid img,.cs-phone img,.cs-how img');
      if (im) openShot(im);
    });

    // things fade up as they arrive
    const items = $$('.facts,.glance,.ch-head,.sec > *,.outro');
    if (REDUCED || !('IntersectionObserver' in window)) return;
    items.forEach(el => el.classList.add('rv'));
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    items.forEach(el => io.observe(el));
    setTimeout(() => items.forEach(el => { if (el.getBoundingClientRect().top < innerHeight) el.classList.add('in'); }), 1200);
  }

  function reveal() { document.documentElement.classList.add('ready'); onScroll(); fit(); }
  addEventListener('pageshow', () => document.documentElement.classList.remove('leave'));   // and never come Back to a covered page
  setTimeout(reveal, 4000);                                         // never leave the veil up

  // screenshots open large
  const lb = $('#lb'), lbImg = $('img', lb); let lbFrom = null;
  function openShot(im) { lbFrom = document.activeElement; lbImg.src = im.currentSrc || im.src; lbImg.alt = im.alt; lb.hidden = false; requestAnimationFrame(() => lb.classList.add('on')); $('.lb-x', lb).focus(); }
  function closeShot() { if (lb.hidden) return; lb.classList.remove('on'); setTimeout(() => { lb.hidden = true; lbImg.removeAttribute('src'); }, 220); if (lbFrom && lbFrom.focus) lbFrom.focus(); }
  lb.addEventListener('click', closeShot);
  addEventListener('keydown', e => { if (e.key === 'Escape') closeShot(); });

  const titleEl = $('#title'), leadEl = $('#lead'), noEl = $('#heroNo'), cover = $('#cover');
  // the two words either side of the next gateway: as large as their side allows
  const nA = $('#nA'), nB = $('#nB');
  const GATE_TOP = .027;                                            // where the stone starts inside the gate picture (the rest above it is empty)
  function fit() {
    const W = next.clientWidth, phone = getComputedStyle(nA).textAlign === 'center', gw = $('#nGate').offsetWidth;
    const room = phone ? W - 32 : (W - gw) / 2 - Math.max(24, W * .035) - 12;
    titleEl.style.fontSize = ''; const tw = titleEl.clientWidth, mw = Math.max(0, ...$$('span', titleEl).map(s => s.offsetWidth));   // a long name still fits the room
    if (mw > tw) titleEl.style.fontSize = (parseFloat(getComputedStyle(titleEl).fontSize) * tw / mw * .995).toFixed(1) + 'px';
    nA.style.fontSize = nB.style.fontSize = '';                      // both words at one size: the longer one decides
    const wide = Math.max(nA.scrollWidth, nB.scrollWidth);
    if (wide > room) nA.style.fontSize = nB.style.fontSize = (parseFloat(getComputedStyle(nA).fontSize) * room / wide).toFixed(1) + 'px';
    if (phone) {                                                     // stacked: the name sits midway between the kicker and the gate's lintel
      const k = $('#nKicker'), g = $('#nGate'), em = parseFloat(getComputedStyle(nA).fontSize), kb = k.offsetTop + k.offsetHeight, gt = g.offsetTop + g.offsetHeight * GATE_TOP;
      const wt = Math.max(kb + 10, (kb + gt) / 2 - em * .91).toFixed(1) + 'px';   // two lines: .92em apart, .9em tall
      nA.style.setProperty('--wt', wt); nB.style.setProperty('--wt', wt);
    } else { nA.style.removeProperty('--wt'); nB.style.removeProperty('--wt'); }
  }

  // one scroll handler: the bar, the hero drifting away, the cover settling, the active chapter
  let ticking = false, active = -2, activeSec = -2, pct = -1;
  function placePill() { const b = tabs[active]; if (!b) { pill.style.opacity = 0; return; } pill.style.opacity = ''; pill.style.width = b.offsetWidth + 'px'; pill.style.transform = `translateX(${b.offsetLeft}px)`; }
  function onScroll() {
    ticking = false;
    const y = scrollY, vh = innerHeight, max = document.documentElement.scrollHeight - vh;
    bar.style.transform = `scaleX(${max > 0 ? clamp(y / max, 0, 1) : 0})`;
    if (!REDUCED && y < hero.offsetHeight) {
      const k = clamp(y / (vh * .5), 0, 1);
      titleEl.style.transform = `translate3d(0,${(y * .1).toFixed(1)}px,0)`; titleEl.style.opacity = (1 - k * .9).toFixed(3);
      leadEl.style.transform = noEl.style.transform = `translate3d(0,${(y * .05).toFixed(1)}px,0)`; leadEl.style.opacity = noEl.style.opacity = (1 - k).toFixed(3);
      const r = cover.getBoundingClientRect(), p = clamp((vh - r.top) / (vh * .75), 0, 1), e = 1 - Math.pow(1 - p, 3);
      cover.style.transform = `perspective(1600px) rotateX(${((1 - e) * 16).toFixed(2)}deg) scale(${(.9 + .1 * e).toFixed(4)})`;
    }
    let a = -1; const line = vh * .42;
    chEls.forEach((ch, i) => { if (ch.getBoundingClientRect().top <= line) a = i; });
    if (a >= 0 && next.getBoundingClientRect().top <= line) a = -1;
    if (a !== active) { active = a; tabs.forEach((b, i) => b.classList.toggle('on', i === a)); sideCh.forEach((li, i) => li.classList.toggle('on', i === a)); placePill(); requestAnimationFrame(placePill); setTimeout(placePill, 320); }
    let s = -1; secEls.forEach((el, i) => { if (el.getBoundingClientRect().top <= line) s = i; });
    if (s !== activeSec) { activeSec = s; sideSec.forEach((el, i) => el.classList.toggle('on', i === s)); }
    if (sideBar) { const r = paper.getBoundingClientRect(), k = clamp((line - r.top) / Math.max(1, r.height), 0, 1), p = Math.round(k * 100); if (p !== pct) { pct = p; sideBar.style.transform = `scaleX(${k.toFixed(3)})`; sidePct.textContent = p + '% read'; } }
    top.classList.toggle('lit', y > hero.offsetHeight - 80 && next.getBoundingClientRect().top > 60);
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', () => { onScroll(); placePill(); fit(); });
  document.fonts && document.fonts.ready.then(() => { placePill(); fit(); });
})();
