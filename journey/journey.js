/* ═══ A walk through the forest — journey.js ═══
   One smoothed scroll value drives everything:
     valley (layered painting, dolly in) → forest walk (WebGL billboards on a
     winding path) → five stone gateways, each opening onto a project room →
     the castle (contact).
   The forest is real 3D: painted sprites placed in world space, a ground
   plane ray-cast in the fragment shader, distance fog per chapter.

   The year turns at every gateway —
   spring to Gate 01, then summer, monsoon, autumn, winter, and spring again at
   the castle. The same paintings, repainted in the shaders by where each tree
   and each piece of ground stands; motes, rain, leaves, snow and petals fall.
   Between gateways the path leaves the straight line (a bend right, a bend left,
   an S, a skewed bend), so the next gateway comes into view round a corner. */
(() => {
  'use strict';
  const HERE = new URL('.', document.currentScript.src).href, ASSETS = new URL('../assets/', HERE).href;   // journey/ and assets/
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, k) => a + (b - a) * k;
  const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PHONE = () => innerWidth <= 820;

  /* ───────── content ───────── */
  const PROJECTS = [
    { key: 'kanakku', c: '#1778cc', name: ['KANAKKU', 'AI'], title: 'Kanakku AI', tag: ['FINTECH PLATFORM — IDEA TO LAUNCH', 'FIGMA MAKE AI · SUPABASE · 2025'],
      lead: 'A FinTech platform taken from idea to launch — brand, product, dashboard and marketing site.', meta: 'End-to-end Product Design · 2025',
      problem: 'Institutions chased fees over WhatsApp and spreadsheets.', solution: 'One ledger with automated reconciliation and clear reminders.', impact: 'Live product with a full brand and design system.',
      shot: ASSETS + 'kanakku-cover.png', kind: '', links: [['Website', 'https://www.kanakkuai.com/'], ['Demo product', 'https://kanakkuaidemo.figma.site/#/signin']] },
    { key: 'ringsizer', c: '#4a58d6', name: ['RING', 'SIZER'], title: 'Ring Sizer', tag: ['UX CASE STUDY → LIVE APP', 'ANDROID · INTERACTION · 2024 — 2025'],
      lead: 'A single screen that removes the biggest reason people don’t buy rings online — now shipped as JustFitIt.', meta: 'UX Case Study → Live app · 2024 — 2025',
      problem: 'Nobody knows their ring size, so nobody checks out.', solution: 'Place a ring on the circle, drag the slider, read the size.', impact: '553K+ impressions, 10K+ likes, and a shipped app on Google Play.',
      shot: ASSETS + 'ringsizer-launch.png', kind: '', links: [['Google Play', 'https://play.google.com/store/apps/details?id=com.justfitit']] },
    { key: 'radius', c: '#6a4ad0', name: ['RADIUS', 'AGENT'], title: 'Radius Agent', tag: ['MOBILE APP — REAL-ESTATE NETWORK', 'IOS · ANDROID · DESIGN SYSTEM · 2024'],
      lead: 'A community-first mobile network helping real-estate agents build connections and grow their business.', meta: 'Product Design · Mobile · 2024',
      problem: 'Agents were juggling leads, learning, and networking across five different apps.', solution: 'Bringing live rooms, referrals, marketplace discovery, and brokerage tools into one experience.', impact: 'One connected home for the agent’s working day.',
      shot: ASSETS + 'radius-prototype.png', kind: 'phone', links: [] },
    { key: 'subscription', c: '#b24a95', name: ['SUBSCRIPTION', 'APP'], title: 'Subscription App', tag: ['MOBILE APP — SUBSCRIPTIONS', 'IOS · ANDROID · DESIGN SYSTEM · 2025'],
      lead: 'A mobile experience for choosing a plan, paying for it and staying in control of it afterwards.', meta: 'Product Design · Mobile · 2025',
      problem: 'Plans blur together at the moment of paying, and managing one later feels like a trap.', solution: 'Plans compared side by side, upgrades in a tap, and renewals and cancellation always in plain sight.', impact: 'A subscription journey a person can follow without asking anyone for help.',
      shot: ASSETS + 'subscription-cover.png', kind: 'phone', links: [] },
    { key: 'bugtracker', c: '#d5602a', name: ['BUG', 'TRACKER'], title: 'Bug Tracker', tag: ['WEB APP — ISSUE TRACKING', 'DASHBOARD · DESIGN SYSTEM · 2024'],
      lead: 'A tracking dashboard that tells a team where its bugs actually are — by state, by priority, by person.', meta: 'Product & Visual Design · 2024',
      problem: 'A bug list says what is broken. It never says what the team should do next.', solution: 'One overview — counts by state, breakdowns by priority and category, and the people beside them.', impact: 'The whole picture in a glance, instead of a filtered list nobody opens.',
      shot: ASSETS + 'bugtracker-cover.jpg', kind: '', links: [] }
  ];

  /* ───────── world layout ───────── */
  const GATE = [46, 84, 122, 160, 198];          // z of each gateway
  const GAP = 1.7, PAST = 1.6, ZEND = 236;
  // between gateways the path swings off the straight line and back: BEND is a wide curve to one side, SWAY an S laid over it.
  // It is flat again at each gateway, so you always step through one head-on; the walk to Gate 01 and the walk to the castle are as they were.
  const BEND = [11, -12, 0, -9], SWAY = [0, 0, 7.5, 4.5], SPAN = 38;
  const bend = z => { let x = 0; for (let i = 0; i < 4; i++) { const u = clamp((z - GATE[i]) / SPAN), q = Math.sin(Math.PI * u); x += q * q * (BEND[i] + SWAY[i] * Math.sin(2 * Math.PI * u)); } return x; };
  const lean = z => Math.hypot(1, bend(z + .5) - bend(z - .5));     // how much wider a sideways offset must be to stay the same distance from a slanting path
  const pathX = z => 3.0 * Math.sin(z * 0.045) + 1.3 * Math.sin(z * 0.11 + 1.3) + bend(z);
  const look = z => { const g = GATE.find(g => g > z + .4), zt = g != null ? Math.min(z + 7, Math.max(g, z + 1.5)) : z + 7; return Math.atan2(pathX(zt) - pathX(z), zt - z); };   // heading: down the path, never past the gateway ahead

  /* ───────── seasons ─────────
     0 spring (as painted) · 1 summer · 2 monsoon · 3 autumn · 4 winter · 5 spring again.
     The world changes just past each gateway (in the shaders, by a thing's own z); the air changes while you are inside the room. */
  const camSeason = z => { let f = 0; for (const g of GATE) f += sm(g - 1.5, g + 1.5, z); return f; };
  const mixS = (f, table) => { const i = Math.min(table.length - 2, Math.floor(f)), k = clamp(f - i); return table[i].map((v, j) => lerp(v, table[i + 1][j], k)); };

  /* ───────── timeline, in viewport heights ───────── */
  const SEG = [], ROOM_LEN = 3.0; let TOTAL = 0;      // ROOM_LEN: screens of scroll a room lasts
  const add = (type, len, d = {}) => { SEG.push({ type, len, a: TOTAL, b: TOTAL + len, ...d }); TOTAL += len; };
  add('front', 1.3);
  add('walk', 4.2, { from: 0, to: GATE[0] - GAP, next: 0, intro: true });
  PROJECTS.forEach((p, i) => {
    add('room', ROOM_LEN, { i });
    if (i < PROJECTS.length - 1) add('walk', 1.5, { from: GATE[i] + PAST, to: GATE[i + 1] - GAP, prev: i, next: i + 1 });
  });
  add('walk', 2.0, { from: GATE[4] + PAST, to: ZEND, prev: 4, last: true });
  add('finale', 1.5);
  const segAt = t => SEG.find(s => t < s.b) || SEG[SEG.length - 1];
  const firstRoom = SEG.find(s => s.type === 'room'), lastWalk = SEG.find(s => s.last), introWalk = SEG[1];

  /* ───────── DOM ───────── */
  const ride = $('#ride'), stage = $('#stage'), front = $('#front'), finale = $('#finale');
  const fore = $('#fore'), flash = $('#flash'), veil = $('#veil'), cueEl = $('#cue'), bar = $('#bar'), words = $('#words'), rooms = $('#rooms');
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

  // rooms
  rooms.innerHTML = PROJECTS.map((p, i) => `
    <section class="room" data-i="${i}" style="--c:${p.c}" aria-label="${esc(p.title)}">
      <div class="room-bg" aria-hidden="true"><img class="b-mount" src="${HERE}img/mountains.webp" alt="" decoding="async"><img class="b-hills" src="${HERE}img/hills.webp" alt="" decoding="async"><img class="b-tree l" src="${HERE}img/t-banyan.webp" alt="" decoding="async"><img class="b-tree r" src="${HERE}img/t-pine.webp" alt="" decoding="async"></div>
      <p class="room-no">Gateway 0${i + 1} / 05</p>
      <div class="room-title"><h2><span>${p.name[0]}</span><span>${p.name[1]}</span></h2><p>${p.tag[0]}</p><p>${p.tag[1]}</p></div>
      <div class="shot-wrap"><div class="shot ${p.kind}"><img src="${p.shot}" alt="${esc(p.title)} — product screen" decoding="async"></div></div>
      <div class="facts">
        <div class="fact lead" data-k="lead"><h3>${esc(p.title)}</h3>${esc(p.lead)}</div>
        <div class="fact" data-k="problem"><i>Problem</i>${esc(p.problem)}</div>
        <div class="fact" data-k="solution"><i>Solution</i>${esc(p.solution)}</div>
        <div class="fact" data-k="impact"><i>Impact</i>${esc(p.impact)}</div>
        <div class="fact cta" data-k="cta">
          <a href="${HERE}case.html?p=${p.key}">Read the case study ↗</a>
          ${p.links.map(([l, u]) => `<a class="ghost" href="${u}" target="_blank" rel="noopener">${l} ↗</a>`).join('')}
        </div>
      </div>
    </section>`).join('');
  const roomEls = $$('.room', rooms).map(el => ({
    el, title: $('.room-title', el), no: $('.room-no', el), shot: $('.shot', el), wrap: $('.shot-wrap', el), col: $('.facts', el),
    facts: Object.fromEntries($$('.fact', el).map(f => [f.dataset.k, f]))
  }));

  // decode the product shots ahead of time so stepping through a gateway never stalls
  addEventListener('load', () => roomEls.forEach(R => { const im = $('img', R.shot); if (im.decode) im.decode().catch(() => {}); }));

  // words that walk with you: [segment, html, class, desktop range, phone range, base transform]
  const CUES = [];
  const word = (seg, cls, html, d, m, base = '') => { const el = document.createElement('div'); el.className = cls; el.innerHTML = html; words.appendChild(el); CUES.push({ seg, el, d, m: m || d, base }); return el; };
  word(introWalk, 'card low', '<h2><span>HELLO,</span><span>I’M VIGNESH</span></h2><p>PRODUCT &amp; VISUAL DESIGNER</p><p>CRAFTING DELIGHTFUL DIGITAL EXPERIENCES</p>', [.04, .19], [.04, .18]);
  word(introWalk, 'prev solo', '<span>PREVIOUSLY DESIGNED FOR</span>', [.2, .45], [.19, .43], 'translateX(-50%)');
  word(introWalk, 'note l', '<i>What I do</i>I transform complex problems into <em>elegant</em> digital experiences.', [.5, .67], [.44, .54]);
  word(introWalk, 'note r', '<i>Where I’ve been</i>For over 6 years, I’ve designed enterprise products that simplify the way thousands of people work.', [.58, .77], [.55, .65]);
  word(introWalk, 'note l', '<i>Today</i>I build scalable design systems, AI-powered experiences, and intelligent workflows that make great products feel <em>effortless.</em>', [.68, .86], [.66, .76]);
  // a number that ticks up by one as it arrives: only the digits that change roll (17 → 18)
  const tick = (from, to, tail) => [...to].map((d, i) => d === from[i] ? d : `<span class="roll"><u><i>${from[i]}</i><i>${d}</i></u></span>`).join('') + tail;
  const statsEl = word(introWalk, 'note stats', `<div><b aria-label="19K+">${tick('18', '19', 'K+')}</b><span>LinkedIn followers</span></div><div><b aria-label="40+">${tick('39', '40', '+')}</b><span>Projects shipped</span></div><div><b aria-label="6+">${tick('5', '6', '+')}</b><span>Years experience</span></div>`, [.62, .87], [.77, .89], 'translateX(-50%)');
  const rolls = $$('.roll u', statsEl); let rollAt = 0;
  SEG.filter(s => s.type === 'walk' && s.next != null).forEach(s => {
    const p = PROJECTS[s.next];
    const el = word(s, 'sign', `Gateway 0${s.next + 1} — <b>${esc(p.title)}</b>`, s.intro ? [.84, .985] : [.3, .97], s.intro ? [.85, .985] : null, 'translateX(-50%)');
    el.style.setProperty('--glow', `color-mix(in srgb, ${p.c} 45%, #fff)`);
  });
  word(lastWalk, 'card low', '<h2><span>THANKS FOR</span><span>WALKING</span></h2><p>ONE LAST STOP — THE CASTLE</p>', [.12, .66]);

  /* ───────── scroll state ───────── */
  const probe = document.createElement('i');                      // 100svh in px: the unit of the scroll timeline (it must not change when a phone's toolbar hides)
  probe.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:100svh;visibility:hidden;pointer-events:none'; document.body.appendChild(probe);
  const svh = () => probe.offsetHeight || stage.clientHeight || innerHeight;
  let H = svh(), VH = stage.clientHeight || H, vhDirty = false, t = 0, tt = 0, time = 0;   // VH: the stage as it is on screen right now (100dvh)
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  let SW = 1;
  function layout() { H = svh(); VH = stage.clientHeight || H; SW = stage.clientWidth || innerWidth; ride.style.height = Math.round((TOTAL + 1) * H) + 'px'; measure(); placePill(); measureLayers(LF); measureLayers(LE); }
  // a phone browser colours its own bars from the page behind the stage: inside a room that is the room's colour, not the sky's
  const themeMeta = document.querySelector('meta[name="theme-color"]'), THEME0 = themeMeta ? themeMeta.content : '';
  function tint(c) { document.body.style.backgroundColor = c; if (themeMeta) themeMeta.content = c || THEME0; }
  function measure() { t = clamp((window.pageYOffset || 0) / H, 0, TOTAL); }
  addEventListener('scroll', measure, { passive: true });
  let lastW = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== lastW || Math.abs(svh() - H) > 120) { lastW = innerWidth; layout(); resizeGL(); } });
  if ('ResizeObserver' in window) new ResizeObserver(() => { const h = stage.clientHeight; if (h && h !== VH) { VH = h; vhDirty = true; } }).observe(stage);   // the toolbar came or went
  addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; mouse.tx = (e.clientX / innerWidth - .5) * 2; mouse.ty = (e.clientY / innerHeight - .5) * 2; }, { passive: true });

  /* ───────── taps ─────────
     On a phone a tap on a link or a button has to work the first time. iOS sends no click when the touch lands while the page
     is still gliding (it takes the touch as "stop"), or when it reads the touch as a hover; the touch itself always arrives.
     So a short, still touch on a link or button is followed here, and the click the browser may still send for it is dropped. */
  let tap = null, tapAt = -1e4, tapOwn = false, scY = window.pageYOffset || 0, scT = 0, scV = 0;
  addEventListener('scroll', () => { const n = performance.now(), y = window.pageYOffset || 0; scV = Math.abs(y - scY) / Math.max(1, n - scT); scY = y; scT = n; }, { passive: true });
  const tapEl = e => e.target && e.target.closest ? e.target.closest('a[href],button') : null;
  document.addEventListener('touchstart', e => {
    const el = e.touches.length === 1 ? tapEl(e) : null, n = performance.now();
    tap = el && !(n - scT < 90 && scV > 1.5) ? { el, x: e.touches[0].clientX, y: e.touches[0].clientY, t: n } : null;   // not a flick caught in full flight
  }, { passive: true });
  document.addEventListener('touchmove', e => { if (tap && Math.hypot(e.touches[0].clientX - tap.x, e.touches[0].clientY - tap.y) > 10) tap = null; }, { passive: true });
  document.addEventListener('touchcancel', () => { tap = null; }, { passive: true });
  document.addEventListener('touchend', e => {
    const k = tap, n = performance.now(); tap = null;
    if (!k || n - k.t > 600 || !k.el.isConnected) return;                // a long press is the browser's own (its link menu)
    const c = e.changedTouches[0]; if (!c || Math.hypot(c.clientX - k.x, c.clientY - k.y) > 10) return;
    if (e.cancelable) e.preventDefault();
    tapAt = n; tapOwn = true; try { k.el.click(); } finally { tapOwn = false; }
  }, { passive: false });
  document.addEventListener('click', e => { if (!tapOwn && performance.now() - tapAt < 700 && tapEl(e)) { e.preventDefault(); e.stopPropagation(); } }, true);

  /* ───────── chapter nav ───────── */
  const chapters = $('#chapters'), pill = $('.pill', chapters), tabs = $$('button', chapters);
  const targets = { front: 0, about: introWalk.a + introWalk.len * .12, work: firstRoom.a + .22 * firstRoom.len, finale: TOTAL };
  let activeTab = '';
  function placePill() { const b = tabs.find(x => x.classList.contains('on')); if (!b) return; pill.style.width = b.offsetWidth + 'px'; pill.style.transform = `translateX(${b.offsetLeft}px)`; }
  function setTab(k) { if (k === activeTab) return; activeTab = k; tabs.forEach(b => b.classList.toggle('on', b.dataset.go === k)); placePill(); }
  let jumpK = 0, jumpTo = null, jumpDir = 0;
  tabs.forEach(b => b.addEventListener('click', () => { jumpTo = targets[b.dataset.go]; jumpDir = 1; }));

  /* ───────── gateway steps ─────────
     A small strip at the foot of the screen through the five gateways: how many there are, which you have passed,
     and how far the walk to the next one has come. A number jumps to that gateway. */
  const stepsEl = $('#steps'), STEP = { v: -9, on: -2, op: -1, b: [], t: [] };
  if (stepsEl) {
    stepsEl.innerHTML = '<span>Gate</span>' + PROJECTS.map((p, i) => `${i ? '<i><b></b></i>' : ''}<button type="button" style="--c:${p.c}" aria-label="Gateway 0${i + 1} — ${esc(p.title)}">0${i + 1}</button>`).join('');
    STEP.b = $$('button', stepsEl); STEP.t = $$('i b', stepsEl);
    const rm = SEG.filter(x => x.type === 'room');
    STEP.b.forEach((b, i) => b.addEventListener('click', () => { jumpTo = rm[i].a + .22 * rm[i].len; jumpDir = 1; }));
  }
  function steps(s, p) {
    if (!stepsEl) return;
    let op = 0, v = -1, on = -1;                                     // v: gateways behind you, plus how far along the walk to the next
    if (s.type === 'room') { v = on = s.i; op = PHONE() || VH < 720 ? 1 - sm(.18, .26, p) : 1; }   // a phone's room (or a short window's) needs its whole screen for reading
    else if (s.type === 'walk') { v = s.intro ? -1 : s.prev + (s.last ? 0 : p); op = s.intro ? sm(.78, .86, p) : s.last ? 1 - sm(.04, .14, p) : 1; }
    op = +op.toFixed(2);
    if (op !== STEP.op) { STEP.op = op; stepsEl.style.opacity = op; stepsEl.style.visibility = op < .01 ? 'hidden' : 'visible'; }
    if (!op) return;
    if (on !== STEP.on || Math.floor(v) !== Math.floor(STEP.v)) STEP.b.forEach((b, i) => {
      b.classList.toggle('on', i === on); b.classList.toggle('done', i <= v && i !== on);
      if (i === on) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
    if (v !== STEP.v) STEP.t.forEach((t, i) => { t.style.transform = `scaleX(${clamp(v - i).toFixed(3)})`; });
    STEP.on = on; STEP.v = v;
  }

  /* ═════════ WebGL forest ═════════ */
  const canvas = $('#world');
  const gl = canvas.getContext('webgl', { alpha: false, antialias: true, premultipliedAlpha: false, powerPreference: 'high-performance' });
  const g2 = fore.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true });
  let glOK = !!gl && !!g2, atlasMeta = null, sprites = [], ready = false, LW = null, LP = null, signMeta = {}; const ftex = {};
  const HI = glOK && gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT).precision > 0 ? 'highp' : 'mediump';

  const G_SEASON = `uniform float uGate[5];
    float season(float z){ float f=0.0; for(int i=0;i<5;i++) f+=smoothstep(uGate[i]+0.2,uGate[i]+5.0,z); return f; }`;
  // repaint one painted pixel for season s. seed: which autumn colour a tree takes · decid: 1 broadleaf, 0 evergreen, .5 a bush or a stone · up: 0 foot → 1 crown
  const G_GRADE = `
    float tri(float s,float k){ return max(0.0,1.0-abs(s-k)); }
    vec3 grade(vec3 c, float s, float seed, float decid, float up){
      float wS=tri(s,1.0), wM=tri(s,2.0), wA=tri(s,3.0), wW=tri(s,4.0);
      float lum=dot(c,vec3(0.3,0.59,0.11));
      float leaf=smoothstep(0.02,0.12,c.g-c.b)*smoothstep(-0.06,0.04,c.g-c.r*0.92)*(1.0-smoothstep(0.82,0.95,lum));   // green things
      vec3 sat=vec3(lum)+(c-vec3(lum))*1.28;
      c=mix(c, sat*vec3(0.88,1.03,0.76), leaf*wS*0.85);                                     // summer: a fuller, deeper green
      c=mix(c, sat*vec3(0.72,0.92,0.82), wM*(0.3+leaf*0.55));                               // monsoon: wet, dark, cool
      vec3 au=mix(mix(vec3(0.96,0.72,0.17),vec3(0.94,0.45,0.10),smoothstep(0.15,0.5,seed)),vec3(0.80,0.22,0.10),smoothstep(0.55,0.95,seed));
      c=mix(c, au*(0.30+lum*1.45), leaf*wA*mix(0.12,0.95,decid));                           // autumn: gold, orange or red; evergreens stay green
      float prop=1.0-abs(decid-0.5)*2.0;
      vec3 sn=mix(vec3(0.62,0.70,0.85),vec3(1.0),smoothstep(0.16,0.52,lum));
      float k=leaf*mix(smoothstep(0.2,0.42,lum)*0.9,0.93,decid);                            // winter: frost on a broadleaf, snow lying on a fir's boughs
      k=max(k, mix(leaf,1.0,prop)*smoothstep(0.5,0.95,up+(lum-0.45)*0.5)*0.9);              // …and a cap of it on top of things
      c=mix(c, sn, k*wW);
      c=mix(c, vec3(lum)*vec3(0.95,0.98,1.06), (1.0-leaf)*(1.0-k)*wW*0.35);                 // bark and stone go cold
      return c;
    }`;
  const VS_BG = `attribute vec2 p; varying vec2 v; void main(){ v=p; gl_Position=vec4(p,0.,1.); }`;
  const FS_BG = `precision ${HI} float;
    varying vec2 v;
    uniform sampler2D uSky,uMnt,uHill,uGround;
    uniform vec3 uCam,uFog,uTint,uSkyT; uniform float uAspect,uF,uYaw,uPitch,uFogNear,uFogFar,uTime,uSea,uSkyK,uHaze;
    ${G_SEASON}${G_GRADE}
    uniform float uBend[4],uSway[4];
    float bendX(float z){ float x=0.0; for(int i=0;i<4;i++){ float u=clamp((z-uGate[i])/38.0,0.0,1.0), q=sin(3.14159265*u); x+=q*q*(uBend[i]+uSway[i]*sin(6.2831853*u)); } return x; }
    float pathX(float z){ return 3.0*sin(z*0.045)+1.3*sin(z*0.11+1.3)+bendX(z); }
    void main(){
      float hy = uF*tan(uPitch);                                   // horizon, in ndc
      vec2 suv = vec2(v.x*0.5+0.5, v.y*0.5+0.5);
      vec3 col = texture2D(uSky, vec2(clamp(0.5+(suv.x-0.5)*0.84*min(1.0,uAspect/1.6)+uYaw*0.10,0.,1.), clamp(1.0-(suv.y*0.6+0.03),0.,1.))).rgb * mix(vec3(1.0),uTint,0.6);
      // the season's own sky, horizon to zenith; the painted clouds stay as its light and shade
      col = mix(col, mix(uFog,uSkyT,smoothstep(0.0,0.8,v.y-hy))*(0.62+dot(col,vec3(0.333))*0.5), uSkyK);
      // far layers sit on the horizon and slide with the camera's heading
      float my = (v.y-(hy-0.06))/0.74;
      if(my>0.0 && my<1.0){ vec4 m = texture2D(uMnt, vec2(clamp(v.x/1.7*0.5+0.5+uYaw*0.22,0.,1.), 1.0-my)); vec3 mc = mix(m.rgb, vec3(dot(m.rgb,vec3(0.3,0.59,0.11))*1.2+0.12), tri(uSea,4.0)*0.6); col = mix(col, mix(mc*uTint,uFog,0.42+uHaze*0.4), m.a); }
      float hyy = (v.y-(hy-0.14))/0.46;
      if(hyy>0.0 && hyy<1.0){ vec2 hu = vec2(clamp(v.x/2.0*0.5+0.5+clamp(uYaw,-0.6,0.6)*0.4,0.,1.), 1.0-hyy); vec4 h = texture2D(uHill, hu);
        vec3 hc = grade(h.rgb, uSea, 0.5+0.5*sin(hu.x*31.0)*sin(hu.y*19.0+hu.x*7.0), 0.6, 0.0); col = mix(col, mix(hc*uTint,uFog,0.3+uHaze*0.4), h.a); }
      col = mix(col, uFog, smoothstep(0.34,0.0,v.y-hy)*0.82);     // haze at the foot of the sky
      // ground: cast this pixel's ray onto y = 0
      vec3 dv = normalize(vec3(v.x*uAspect/uF, v.y/uF, 1.0));
      float cp=cos(uPitch), sp=sin(uPitch), cy=cos(uYaw), sy=sin(uYaw);
      float wy = dv.y*cp - dv.z*sp, z1 = dv.y*sp + dv.z*cp;
      vec3 dw = vec3(dv.x*cy + z1*sy, wy, -dv.x*sy + z1*cy);
      if(dw.y < -0.0008){
        float tt = uCam.y/(-dw.y);
        vec2 pos = uCam.xz + dw.xz*tt;
        vec3 g = texture2D(uGround, pos*0.27).rgb;
        vec3 g2 = texture2D(uGround, pos*0.043+0.37).rgb;
        g = mix(g, g*(0.55+g2*1.1), 0.55);
        float wob = (g2.g-0.4)*1.1;
        float bm = bendX(pos.y+0.5)-bendX(pos.y-0.5);                // the path keeps its width where it slants
        float pm = 1.0 - smoothstep(0.7,1.55, abs(pos.x-pathX(pos.y))/sqrt(1.0+bm*bm)+wob);
        float lum = dot(g,vec3(0.3,0.59,0.11));
        vec3 dirt = vec3(0.80,0.63,0.44)*(0.62+lum*0.95);
        // the floor of each season, by where this piece of ground lies
        float sg = season(pos.y), wS=tri(sg,1.0), wM=tri(sg,2.0), wA=tri(sg,3.0), wW=tri(sg,4.0);
        g = mix(g, g*vec3(1.02,1.10,0.78), wS);                                              // summer grass
        g = mix(g, g*vec3(0.70,0.88,0.80), wM);                                              // rain-soaked
        g = mix(g, vec3(lum)*vec3(1.95,1.12,0.42)+g*0.25, wA*0.62);                          // a carpet of fallen leaves
        g = mix(g, mix(vec3(0.72,0.80,0.93), vec3(1.0), smoothstep(0.1,0.42,lum*0.6+g2.g*0.4)), wW*0.95);   // snow
        dirt = mix(dirt, dirt*vec3(0.60,0.58,0.60), wM);                                     // mud
        dirt = mix(dirt, vec3(0.80,0.84,0.93)*(0.82+lum*0.45), wW*0.8);                      // trodden snow
        vec3 gc = mix(g, dirt, pm*0.88) * uTint;
        // dappled light sliding slowly across the floor (none under a monsoon sky)
        float dap = texture2D(uGround, pos*0.021 + vec2(uTime*0.004,0.0)).g;
        gc *= mix(0.86 + smoothstep(0.32,0.6,dap)*0.34, 0.96, wM*0.8);
        col = mix(gc, uFog, smoothstep(uFogNear,uFogFar,tt));
      }
      gl_FragColor = vec4(col,1.0);
    }`;
  const VS_SP = `attribute vec3 aPos; attribute vec2 aUV; attribute vec4 aCol; attribute float aKind;
    uniform vec3 uCam; uniform float uAspect,uF,uYaw,uPitch,uFogNear,uFogFar;
    varying vec2 vUV; varying vec4 vCol; varying float vFog,vKind,vS;
    ${G_SEASON}
    void main(){
      vS = season(aPos.z);
      vec3 d = aPos-uCam; float cy=cos(uYaw), sy=sin(uYaw), cp=cos(uPitch), sp=sin(uPitch);
      float x1 = d.x*cy - d.z*sy, z1 = d.x*sy + d.z*cy;
      float y2 = d.y*cp + z1*sp, z2 = -d.y*sp + z1*cp;
      vUV=aUV; vCol=aCol; vKind=aKind; vFog = smoothstep(uFogNear,uFogFar,z2);
      gl_Position = vec4(x1*uF/uAspect, y2*uF, 0.0, z2);
    }`;
  const FS_SP = `precision mediump float;
    uniform sampler2D uAtlas; uniform vec3 uFog,uTint;
    varying vec2 vUV; varying vec4 vCol; varying float vFog,vKind,vS;
    ${G_GRADE}
    void main(){
      if(vKind>0.5){                                               // gateway light
        float d = length((vUV-0.5)*2.0);
        float a = smoothstep(1.0,0.3,d);
        vec3 c = mix(vCol.rgb*1.06, vCol.rgb*0.72, smoothstep(0.15,0.95,d));          // richer toward the rim
        c = mix(c, mix(vCol.rgb, vec3(1.0), 0.62), smoothstep(0.62,0.0,d));           // lighter tint of the same colour
        c = mix(c, vec3(1.0), smoothstep(0.26,0.0,d)*0.85);                           // small white heart
        c += vCol.rgb*0.10*(0.5-vUV.y);                                               // a touch brighter at the top
        gl_FragColor = vec4(c, a*vCol.a);
      } else {
        vec4 c = texture2D(uAtlas, vUV);
        if(c.a<0.02) discard;
        gl_FragColor = vec4(mix(grade(c.rgb, vS, vCol.r, vCol.g, vCol.b)*uTint, uFog, vFog), c.a*vCol.a);   // a painted sprite carries (seed, decid, up) in its colour
      }
    }`;

  let pBG, pSP, U_BG = {}, U_SP = {}, quad, spBuf, spData, tex = {}, BG_P = 0, SP_ATTR = [];
  const MAXS = 900, STRIDE = 10;
  function sh(type, src, g = gl) { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s)); return s; }
  function prog(vs, fs, g = gl) { const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, vs, g)); g.attachShader(p, sh(g.FRAGMENT_SHADER, fs, g)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p)); return p; }
  const unis = (p, names) => Object.fromEntries(names.map(n => [n, gl.getUniformLocation(p, n)]));
  function texture(url, { repeat = false, mip = false, pre = false } = {}, g = gl) {
    const tx = g.createTexture(), out = { tx, w: 0, h: 0 }; g.bindTexture(g.TEXTURE_2D, tx);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
    out.done = new Promise(res => {
      const im = new Image(); im.decoding = 'async';
      im.onload = () => {
        g.bindTexture(g.TEXTURE_2D, tx); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, pre);
        g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im);
        g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        const w = repeat ? g.REPEAT : g.CLAMP_TO_EDGE;
        g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, w); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, w);
        g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
        if (mip) { g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); }
        else g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
        out.w = im.naturalWidth; out.h = im.naturalHeight; res(true);
      };
      im.onerror = () => res(false); im.src = url;
    });
    return out;
  }

  /* flat painted layers (the valley and the castle): a textured quad per layer,
     placed from the CSS box of its ghost element plus this frame's dolly. */
  const VS_L = `attribute vec2 aP; attribute vec2 aT; varying vec2 vT; void main(){ vT=aT; gl_Position=vec4(aP,0.,1.); }`;
  const FS_L = `precision mediump float; uniform sampler2D uTex; uniform vec4 uCol, uWave; uniform float uTime; varying vec2 vT;
    void main(){
      vec2 uv = vT;
      // a flag: inside uWave (u0,v0,u1,v1) the picture ripples, pinned at the pole (u0) and freest at the tip
      if(uv.x>uWave.x && uv.x<uWave.z && uv.y>uWave.y && uv.y<uWave.w){
        float t = clamp((uv.x-uWave.x)/(uWave.z-uWave.x)*1.5, 0.0, 1.0);
        uv.y += (sin(uTime*1.25 - t*5.0)*0.0042 + sin(uTime*0.7 - t*2.2)*0.0020) * t;
        uv.x += sin(uTime*0.9 - t*3.2)*0.0034 * t;
        uv.y = min(uv.y, uWave.w - 0.0016);
      }
      vec4 c = texture2D(uTex, uv); gl_FragColor = vec4(c.rgb*uCol.rgb, c.a)*uCol.a;
    }`;
  function layerPainter(g) {
    const p = prog(VS_L, FS_L, g), aP = g.getAttribLocation(p, 'aP'), aT = g.getAttribLocation(p, 'aT');
    const uTex = g.getUniformLocation(p, 'uTex'), uCol = g.getUniformLocation(p, 'uCol'), uWave = g.getUniformLocation(p, 'uWave'), uTime = g.getUniformLocation(p, 'uTime'), buf = g.createBuffer(), d = new Float32Array(16);
    return {
      begin() {
        g.useProgram(p); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);        // textures are premultiplied
        g.bindBuffer(g.ARRAY_BUFFER, buf); g.enableVertexAttribArray(aP); g.enableVertexAttribArray(aT);
        g.vertexAttribPointer(aP, 2, g.FLOAT, false, 16, 0); g.vertexAttribPointer(aT, 2, g.FLOAT, false, 16, 8);
        g.activeTexture(g.TEXTURE0); g.uniform1i(uTex, 0);
      },
      quad(t, r, c, uv, tint, alpha, wave) {
        const ox = r.x + c.ox * r.w, oy = r.y + c.oy * r.h, k = c.s;
        const X = x => ((ox + (x - ox) * k + c.x) / SW) * 2 - 1, Y = y => 1 - ((oy + (y - oy) * k + c.y) / VH) * 2;
        const x0 = X(r.x), x1 = X(r.x + r.w), y0 = Y(r.y), y1 = Y(r.y + r.h);
        d.set([x0, y0, uv[0], uv[1], x1, y0, uv[2], uv[1], x0, y1, uv[0], uv[3], x1, y1, uv[2], uv[3]]);
        g.bufferData(g.ARRAY_BUFFER, d, g.DYNAMIC_DRAW); g.bindTexture(g.TEXTURE_2D, t.tx);
        g.uniform4f(uCol, tint[0], tint[1], tint[2], alpha);
        if (wave) { g.uniform4f(uWave, wave[0], wave[1], wave[2], wave[3]); g.uniform1f(uTime, time); } else g.uniform4f(uWave, 0, 0, 0, 0);
        g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
      },
      end() { g.disableVertexAttribArray(aP); g.disableVertexAttribArray(aT); g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA); }
    };
  }
  function resizeGL() {
    if (!glOK) return;
    const cw = stage.clientWidth, ch = stage.clientHeight;
    const d = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(1.7e6 / Math.max(1, cw * ch))), w = Math.round(cw * d), h = Math.round(ch * d);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); fore.width = w; fore.height = h; g2.viewport(0, 0, w, h); if (fx) { fx.width = w; fx.height = h; } }
  }

  /* sprites: a seeded forest on both sides of the path, props near it, gateways on it */
  function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const SIGNS = [['zoho', 13.5, -1], ['openweaver', 16.5, 1], ['fidisys', 19.5, -1]];   // name, z along the path, side
  function plant() {
    const r = mulberry(11), out = [];
    const TREES = [['pine', 8.6, 3], ['spruce', 7.4, 3], ['oak', 6.4, 2.4], ['banyan', 6.6, 1.2], ['autumn', 5.8, 1.6], ['birch', 6.0, 1.6]];
    const PROPS = [['bush', 1.1], ['fern', 1.0], ['boulder', .9], ['flowers', .95], ['shrub', .95], ['log', .75], ['flowers', .8], ['fern', .8]];
    const nearGate = z => GATE.some(g => Math.abs(z - g) < 3.4);
    const pick = zone => {                                         // each chapter leans on different trees
      const w = TREES.map(([n, , base]) => { const k = { 0: { autumn: 1.6 }, 1: { oak: 2.4, birch: 2, banyan: 1.6, autumn: 0 }, 2: { banyan: 3.2, oak: 1.6, spruce: 1.4, birch: .6, autumn: 0 }, 3: { autumn: 3.2, oak: 2.6, birch: 2.4, pine: .45, spruce: .45, banyan: .6 }, 4: { pine: 2.4, spruce: 2.4, birch: 1.8, oak: 1, autumn: 0, banyan: 0 }, 5: { autumn: 2.5, birch: 2 } }[zone][n]; return base * (k == null ? 1 : k); });
      let x = r() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) { x -= w[i]; if (x <= 0) return TREES[i]; } return TREES[0];
    };
    for (let z = -4; z < ZEND + 46; z += 1.05) {
      const zone = GATE.filter(g => z > g).length;
      const thin = z > ZEND - 14 ? clamp((ZEND + 30 - z) / 44) : 1;  // the forest opens up near the castle
      for (const side of [-1, 1]) {
        const n = 1 + (r() < .8 ? 1 : 0) + (r() < .4 ? 1 : 0);
        for (let k = 0; k < n; k++) {
          const off = 2.9 + Math.pow(r(), 1.7) * 22, zz = z + (r() - .5) * 1.0;
          if (r() > thin || (nearGate(zz) && off < 4.6)) continue;
          const [name, hh] = pick(zone);
          out.push({ n: name, x: pathX(zz) + side * off * lean(zz), z: zz, h: hh * (0.82 + r() * 0.42), s: r() * 6.28, flip: r() < .5 });
        }
        if (r() < .72) {
          const off = 1.75 + r() * 4.6, zz = z + (r() - .5), [name, hh] = PROPS[(r() * PROPS.length) | 0];
          if (!(nearGate(zz) && off < 3.2)) out.push({ n: zone === 4 && name === 'flowers' ? 'boulder' : name, x: pathX(zz) + side * off * lean(zz), z: zz, h: hh * (0.8 + r() * 0.5), s: r() * 6.28, flip: r() < .5, prop: true });   // no flowers in the snow
        }
      }
    }
    GATE.forEach((g, i) => {
      const x = pathX(g);
      out.push({ n: 'portal', x, z: g, h: 5.0, gate: i });
      out.push({ glow: i, x, z: g + 0.06, h: 5.0 });
      out.push({ n: 'gate' + (i + 1), x, z: g - 0.02, h: .37, y: 4.352, sign: true, prop: true });   // GATE 01…05, carved in the lintel
      [[-2.9, .7, 'stone', 2.5], [3.0, 1.1, 'stone2', 1.9], [-4.3, 2.2, 'stone2', 1.6], [4.5, 2.6, 'stone', 2.9], [-2.3, -1.2, 'flowers', .8], [2.5, -1.0, 'fern', .9]]
        .forEach(([dx, dz, n, h]) => out.push({ n: i === 4 && n === 'flowers' ? 'boulder' : n, x: x + dx, z: g + dz, h, s: dx, prop: true }));
    });
    // the companies: a small tree beside the path for each, its logo on a board hanging from a branch
    SIGNS.forEach(([n, z, side]) => {
      const x = pathX(z) + side * (innerWidth < 820 ? 1.7 : 2.5);
      for (let i = out.length - 1; i >= 0; i--) { const s = out[i]; if (s.gate == null && s.glow == null && s.z > z - 6 && s.z < z + 1.4 && Math.abs(s.x - x) < 3.1) out.splice(i, 1); }   // nothing in front of the board
      out.push({ n, x, z, h: 4.0, s: z, sign: true });
    });
    const DECID = { oak: 1, birch: 1, banyan: 1, autumn: 1, pine: 0, spruce: 0 };
    out.forEach(s => { s.sd = Math.abs((s.s || 0) * 7.13) % 1; s.dc = DECID[s.n] == null ? .5 : DECID[s.n]; });
    out.sort((a, b) => a.z - b.z);
    return out;
  }

  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  // one row per season: haze (and horizon), the light on everything, the zenith, and the air itself
  const FOGS = ['#f6d3bd', '#e4eec6', '#b9c9cb', '#f3cd97', '#e9eef7', '#ffe2c6'].map(hex);
  const TINTS = [[1, .94, .9], [1.02, 1.03, .88], [.84, .92, .94], [1.06, .94, .8], [.95, .98, 1.06], [1, .96, .9]];
  const SKYT = ['#f6d3bd', '#74b8ea', '#6c828d', '#d7a98a', '#a9b9e4', '#ffe2c6'].map(hex);
  const AIR = [[0, 9, 54, 46, 0], [.78, 9, 56, 48, 0], [.9, 5, 40, 34, .8], [.72, 9, 54, 46, .15], [.85, 7, 48, 42, .35], [0, 9, 54, 46, 0]];   // sky repainted · fog near · fog far (wide, tall screen) · haze over the far hills
  const GLOW = PROJECTS.map(p => hex(p.c));

  function initGL() {
    try {
      pBG = prog(VS_BG, FS_BG); pSP = prog(VS_SP, FS_SP);
      U_BG = unis(pBG, ['uSky', 'uMnt', 'uHill', 'uGround', 'uCam', 'uFog', 'uTint', 'uAspect', 'uF', 'uYaw', 'uPitch', 'uFogNear', 'uFogFar', 'uTime', 'uSea', 'uSkyK', 'uHaze', 'uSkyT', 'uGate[0]', 'uBend[0]', 'uSway[0]']);
      U_SP = unis(pSP, ['uAtlas', 'uCam', 'uFog', 'uTint', 'uAspect', 'uF', 'uYaw', 'uPitch', 'uFogNear', 'uFogFar', 'uGate[0]']);
      BG_P = gl.getAttribLocation(pBG, 'p');
      SP_ATTR = [['aPos', 3, 0], ['aUV', 2, 12], ['aCol', 4, 20], ['aKind', 1, 36]].map(a => [...a, gl.getAttribLocation(pSP, a[0])]);
      quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      spData = new Float32Array(MAXS * 6 * STRIDE); spBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, spBuf); gl.bufferData(gl.ARRAY_BUFFER, spData.byteLength, gl.DYNAMIC_DRAW);
      tex.sky = texture(HERE + 'img/sky.jpg'); tex.mnt = texture(HERE + 'img/mountains.webp'); tex.hill = texture(HERE + 'img/hills.webp');
      tex.ground = texture(HERE + 'img/ground.jpg', { repeat: true, mip: true }); tex.atlas = texture(HERE + 'img/atlas.webp', { mip: true }); tex.signs = texture(HERE + 'img/signs.webp?4', { mip: true });
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST); gl.clearColor(.96, .84, .76, 1);
      LW = layerPainter(gl); tex.skyL = texture(HERE + 'img/sky.jpg', { pre: true }); tex.mntL = texture(HERE + 'img/mountains.webp', { pre: true });
      LP = layerPainter(g2); g2.clearColor(0, 0, 0, 0); g2.disable(g2.DEPTH_TEST);
      for (const [k, f] of [['hills', 'hills.webp'], ['castle', 'castle.webp?2'], ['mist', 'mist.png'], ['pine', 't-pine.webp'], ['oak', 't-oak.webp'], ['spruce', 't-spruce.webp'], ['autumn', 't-autumn.webp']]) ftex[k] = texture(HERE + 'img/' + f, { pre: true }, g2);
      resizeGL();
      Promise.all([fetch(HERE + 'img/atlas.json').then(r => r.json()), fetch(HERE + 'img/signs.json?4').then(r => r.json()).catch(() => ({})), tex.atlas.done, tex.ground.done]).then(([meta, sm_]) => { atlasMeta = meta; signMeta = sm_; sprites = plant(); ready = true; });
    } catch (e) { console.warn('forest: WebGL unavailable —', e.message); glOK = false; document.body.classList.add('no-gl'); }
  }

  const vis = [];
  function drawWorld(camZ) {
    const aspect = canvas.width / canvas.height, fov = (aspect < .8 ? 76 : 58) * Math.PI / 180, F = 1 / Math.tan(fov / 2);
    const cx = pathX(camZ) + mouse.x * .28, cyy = 1.58 + Math.sin(camZ * 1.9) * .03;
    const yaw = look(camZ) + mouse.x * .07, pitch = .05 + mouse.y * .035;
    const sea = camSeason(camZ), fog = mixS(sea, FOGS), tint = mixS(sea, TINTS), air = mixS(sea, AIR), near = air[1], far = aspect < .8 ? air[3] : air[2];

    gl.useProgram(pBG);
    [['uSky', tex.sky], ['uMnt', tex.mnt], ['uHill', tex.hill], ['uGround', tex.ground]].forEach(([n, tx], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tx.tx); gl.uniform1i(U_BG[n], i); });
    gl.uniform3f(U_BG.uCam, cx, cyy, camZ); gl.uniform3fv(U_BG.uFog, fog); gl.uniform3fv(U_BG.uTint, tint);
    gl.uniform1f(U_BG.uAspect, aspect); gl.uniform1f(U_BG.uF, F); gl.uniform1f(U_BG.uYaw, yaw); gl.uniform1f(U_BG.uPitch, pitch);
    gl.uniform1f(U_BG.uFogNear, near); gl.uniform1f(U_BG.uFogFar, far); gl.uniform1f(U_BG.uTime, time);
    gl.uniform1f(U_BG.uSea, sea); gl.uniform1f(U_BG.uSkyK, air[0]); gl.uniform1f(U_BG.uHaze, air[4]); gl.uniform3fv(U_BG.uSkyT, mixS(sea, SKYT)); gl.uniform1fv(U_BG['uGate[0]'], GATE); gl.uniform1fv(U_BG['uBend[0]'], BEND); gl.uniform1fv(U_BG['uSway[0]'], SWAY);
    SP_ATTR.forEach(([, , , l]) => gl.disableVertexAttribArray(l));
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(BG_P); gl.vertexAttribPointer(BG_P, 2, gl.FLOAT, false, 0, 0);
    gl.disable(gl.BLEND); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.enable(gl.BLEND);
    gl.disableVertexAttribArray(BG_P);

    // billboards, far → near
    const rx = Math.cos(yaw), rz = -Math.sin(yaw), fx = Math.sin(yaw), fz = Math.cos(yaw);
    let lo = 0, hi = sprites.length; const zMax = camZ + far + 2;
    while (lo < hi) { const m = (lo + hi) >> 1; if (sprites[m].z < zMax) lo = m + 1; else hi = m; }
    // on a bend the view is no longer straight down z: gather what is in front of the camera, then paint it far → near along the view
    vis.length = 0;
    for (let i = lo - 1; i >= 0; i--) {
      const s = sprites[i]; if (s.z < camZ - 28) break;
      const dx = s.x - cx, dz = s.z - camZ, depth = dx * fx + dz * fz;
      if (depth < .35 || depth > far + 2 || Math.abs(dx * rx + dz * rz) > depth * aspect / F * 1.1 + 7) continue;
      s.d = depth; vis.push(s);
    }
    vis.sort((a, b) => b.d - a.d);
    let n = 0, curT = -1; const runs = [];                           // runs: stretches of sprites that share a texture
    for (let i = Math.max(0, vis.length - MAXS); i < vis.length; i++) {
      const s = vis[i], depth = s.d;
      let u0, v0, u1, v1, w, h = s.h, kind = 0, col = [1, 1, 1, 1], bx = s.x, by = 0;
      if (s.glow != null) {
        const pm = atlasMeta.portal, d = pm.door, pw = h * pm.ar, c = GLOW[s.glow];
        const dw = (d[2] - d[0]) * pw, dh = (d[3] - d[1]) * h;
        w = dw * 1.9; by = (1 - d[3]) * h - dh * .22; h = dh * 1.44; bx = s.x + ((d[0] + d[2]) / 2 - .5) * pw;
        u0 = 0; v0 = 0; u1 = 1; v1 = 1; kind = 1;
        col = [c[0], c[1], c[2], .97 + Math.sin(time * 2.2 + s.glow) * .03];
      } else {
        const m = (s.sign ? signMeta : atlasMeta)[s.n]; if (!m) continue;
        w = h * m.ar; by = s.y || 0; u0 = s.flip ? m.u1 : m.u0; u1 = s.flip ? m.u0 : m.u1; v0 = m.v0; v1 = m.v1;
        col[0] = s.sd; col[1] = s.dc;
        col[3] = sm(.35, 1.6, depth) * (1 - sm(far - 5, far + 1, depth));
        if (col[3] <= .003) continue;
      }
      const sway = (s.prop || s.gate != null || kind || REDUCED) ? 0 : Math.sin(time * .9 + s.s) * .012 * h;
      const tk = s.sign ? 1 : 0; if (tk !== curT) { runs.push([n, tk]); curT = tk; }
      const hw = w / 2, o = n * 6 * STRIDE;
      const P = [[-hw, 0, u0, v1], [hw, 0, u1, v1], [-hw, 1, u0, v0], [hw, 0, u1, v1], [hw, 1, u1, v0], [-hw, 1, u0, v0]];
      for (let k = 0; k < 6; k++) {
        const [px, py, uu, vv] = P[k], q = o + k * STRIDE, sx = px + py * sway;
        spData[q] = bx + rx * sx; spData[q + 1] = by + py * h; spData[q + 2] = s.z + rz * sx;
        spData[q + 3] = uu; spData[q + 4] = vv; spData[q + 5] = col[0]; spData[q + 6] = col[1]; spData[q + 7] = kind ? col[2] : s.sign ? 0 : s.gate != null ? 8.9 * py - 7.95 : py; spData[q + 8] = col[3]; spData[q + 9] = kind;   // q+7 is 'up' for a painted sprite: only the very top of a gateway takes a cap of snow
      }
      n++;
    }
    gl.useProgram(pSP); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.atlas.tx); gl.uniform1i(U_SP.uAtlas, 0);
    gl.uniform3f(U_SP.uCam, cx, cyy, camZ); gl.uniform3fv(U_SP.uFog, fog); gl.uniform3fv(U_SP.uTint, tint);
    gl.uniform1f(U_SP.uAspect, aspect); gl.uniform1f(U_SP.uF, F); gl.uniform1f(U_SP.uYaw, yaw); gl.uniform1f(U_SP.uPitch, pitch);
    gl.uniform1f(U_SP.uFogNear, near); gl.uniform1f(U_SP.uFogFar, far); gl.uniform1fv(U_SP['uGate[0]'], GATE);
    gl.bindBuffer(gl.ARRAY_BUFFER, spBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, spData.subarray(0, n * 6 * STRIDE));
    SP_ATTR.forEach(([, sz, off, l]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, sz, gl.FLOAT, false, STRIDE * 4, off); });
    runs.forEach(([from, tk], i) => { const to = i + 1 < runs.length ? runs[i + 1][0] : n; gl.bindTexture(gl.TEXTURE_2D, (tk ? tex.signs : tex.atlas).tx); gl.drawArrays(gl.TRIANGLES, from * 6, (to - from) * 6); });
  }

  /* ═════════ layered paintings (valley + castle) ═════════ */
  const PAINTED = ['sky', 'mount', 'hills', 'castle', 'near', 'l1', 'l2', 'r1', 'r2', 'm1', 'm2'];
  function layers(root) {
    const g = s => $(s, root);
    const L = { root, sky: g('.f-sky'), mount: g('.f-mount'), a: g('.title .a'), b: g('.title .b'), sm: $$('.title small', root), hills: g('.f-hills:not(.near)'), castle: g('.f-castle'), near: g('.f-hills.near'),
      l1: g('.f-tree.l1'), l2: g('.f-tree.l2'), r1: g('.f-tree.r1'), r2: g('.f-tree.r2'), m1: g('.f-mist.m1'), m2: g('.f-mist.m2'), rect: {}, cmd: {} };
    $$('img', root).forEach(im => { if (!im.complete) im.addEventListener('load', () => measureLayers(L), { once: true }); });
    return L;
  }
  function measureLayers(L) { for (const k of PAINTED) { const el = L[k]; L.rect[k] = el && el.offsetWidth ? { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight } : null; } }
  const LF = layers(front), LE = layers(finale), endEl = $('#end');
  function dolly(L, q, par = 1, k = 1) {                           // k: 0→1 entrance (things rise out of the mist)
    const vw = innerWidth / 100, vh = H / 100, mx = mouse.x * par, my = mouse.y * par, kk = 1 - k;
    const T = (el, x, y, s, o, origin) => { if (!el) return; el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${s.toFixed(4)})`; if (o != null) el.style.opacity = o.toFixed(3); if (origin) el.style.transformOrigin = origin; };
    const P = (key, x, y, s, o = 1, ox = .5, oy = .5) => { L.cmd[key] = { x, y, s, o, ox, oy }; };
    const drift = REDUCED ? 0 : Math.sin(time * .24) * .035 * SW, drift2 = REDUCED ? 0 : Math.sin(time * .17 + 2) * .045 * SW;
    P('sky', -mx * 6, -my * 4, 1 + q * .08);
    P('mount', -mx * 12, -my * 6 + q * 3 * vh, 1 + q * .16, 1, .5, 1);
    const to = 1 - sm(.22, .62, q), ph = PHONE();
    T(L.a, -mx * 16 - q * (ph ? 0 : 24) * vw, -my * 8 - q * (ph ? 10 : 2) * vh + kk * 60, 1 + q * .34, to * k, ph ? '50% 50%' : '100% 50%');
    T(L.b, -mx * 16 + q * (ph ? 0 : 24) * vw, -my * 8 - q * (ph ? 6 : 2) * vh + kk * 90, 1 + q * .34, to * k, ph ? '50% 50%' : '0% 50%');
    L.sm.forEach(el => T(el, -mx * 16, -my * 8 + kk * 40, 1, (1 - sm(.06, .32, q)) * sm(.55, 1, k)));
    P('birds', -mx * 19, -my * 9 + q * 9 * vh, 1 + q * .42, (1 - sm(.34, .7, q)) * sm(.25, 1, k));
    P('hills', -mx * 24, -my * 10 + q * 12 * vh, 1 + q * .55, 1, .5, 1);
    P('castle', -mx * 34, -my * 14 + q * 46 * vh + kk * 16 * vh, 1 + q * 1.9, (1 - sm(.6, .9, q)) * sm(0, .7, k), .5, .62);
    P('near', -mx * 50, -my * 18 + q * 30 * vh, 1 + q * 1.5, 1, .5, 1);
    P('l1', -mx * 80 - q * 78 * vw - kk * 14 * vw, -my * 24, 1 + q * 1.9, k, 0, 1);
    P('l2', -mx * 110 - q * 96 * vw - kk * 20 * vw, -my * 30, 1 + q * 2.4, k, 0, 1);
    P('r1', -mx * 80 + q * 78 * vw + kk * 14 * vw, -my * 24, 1 + q * 1.9, k, 1, 1);
    P('r2', -mx * 110 + q * 96 * vw + kk * 20 * vw, -my * 30, 1 + q * 2.4, k, 1, 1);
    P('m1', -mx * 60 + drift, -q * 44 * vh, 1 + q * 1.7, .85, .5, 1);
    P('m2', -mx * 90 + drift2, -q * 66 * vh, 1 + q * 2.6, .8, .5, 1);
  }
  /* birds: a few white egrets crossing the sky between the mountains and the castle.
     Small SVGs (sharp on any screen); both wings are drawn, one swept back and one forward, and they beat together. */
  const FLOCKS = [                                                 // T: seconds to cross, off: where in the crossing it starts, y/rise: height, hs: half a bird in screen heights
    { n: 4, T: 70, off: .4, y: .258, rise: .02, hs: .015, a: .92, sd: 7, Tm: 30, ym: .335, hsm: .019 }   // …m: on a phone (quicker across the narrow screen, level with the flag)
  ];
  const birdsEl = $('#birds'), BIRDS = [];
  for (const f of FLOCKS) {                                        // a loose V behind a leader
    const r = mulberry(f.sd);
    for (let i = 0; i < f.n; i++) {
      const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1, el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      el.setAttribute('viewBox', '-50 -50 100 100');
      el.innerHTML = (PHONE() ? '<g>' : '<g filter="url(#bird-brush)">')                // painted, not drawn: no outline, soft brushy edges, light from above
        + '<g transform="translate(9 -2.5)"><path class="wf" fill="url(#bird-far)" d="M9 0C12-12 15-26 20-40C7-31-4-15-8 0Z"/></g>'
        + '<path fill="url(#bird-body)" d="M-32 1C-22-4.5 2-8 18-4.5C25-3 31-6 36.5-5.6C39.5-5.4 41.5-4 41.5-2.8L41.5-2C35-.8 29 2.4 19 4.6C5 8-16 7-32 1Z"/>'
        + '<path fill="#d9a05a" d="M41-4L49-2.7L41.3-2Z"/>'
        + '<g transform="translate(3 -2.5)"><path class="wn" fill="url(#bird-wing)" d="M-12 0C-14-12-17-27-27-43C-14-37 3-20 9 0Z"/></g></g>';
      birdsEl.appendChild(el);
      BIRDS.push({ f, el, wf: $('.wf', el), wn: $('.wn', el), ox: -row * 2.0 + (r() - .5) * .7, oy: side * row * .8 + (r() - .5) * .5, s: r() * 6.28, sc: .86 + r() * .3, w: 8.2 + r() * 2.6, size: 0 });
    }
  }
  function birds(c, alpha) {
    const op = c ? c.o * alpha : 0;
    if (op < .004) { if (birdsEl.style.visibility !== 'hidden') birdsEl.style.visibility = 'hidden'; return; }
    birdsEl.style.visibility = 'visible'; birdsEl.style.opacity = op.toFixed(3);
    const t = REDUCED ? 0 : time, ox = SW * .5, oy = H * .62, ph = PHONE();
    for (const b of BIRDS) {
      const f = b.f, u = (t / (ph ? f.Tm : f.T) + f.off) % 1, hs = (ph ? f.hsm : f.hs) * H * b.sc, fy = ph ? f.ym : f.y;
      const wb = t * b.w + b.s, gl_ = sm(.5, .9, Math.sin(t * .31 + b.s * 1.7)), amp = 1 - .85 * gl_;         // now and then a bird glides
      const sy = Math.sin(wb + .4 * Math.sin(wb)) * .95 * amp + .12 + .25 * gl_, lag = Math.cos(wb) * .16 * amp;
      let x = (-.05 + 1.2 * u) * SW + b.ox * hs + Math.sin(t * .37 + b.s) * .25 * hs;
      const xb = x / SW, k = sm(.02, .17, xb) * (1 - sm(.83, .98, xb));                                   // 0 at either end of the crossing
      let y = (fy + f.rise * u + Math.sin(u * 9 + f.sd) * .012) * VH + b.oy * hs + Math.sin(t * .6 + b.s * 2) * .2 * hs - sy * .05 * hs;
      x = ox + (x - ox) * c.s + c.x; y = oy + (y - oy) * c.s + c.y;
      const h = hs * c.s, size = Math.round(h * 4) / 2;
      if (size !== b.size) { b.size = size; b.el.style.width = b.el.style.height = size + 'px'; }
      b.el.style.opacity = (f.a * k).toFixed(3);
      const bl = k < .995 ? `blur(${((1 - k) * (ph ? 1.4 : 2.6)).toFixed(2)}px)` : 'none'; if (bl !== b.bl) { b.bl = bl; b.el.style.filter = bl; }   // far off they are soft and small
      b.el.style.transform = `translate3d(${(x - h).toFixed(1)}px,${(y - h).toFixed(1)}px,0) scale(${(.7 + .3 * k).toFixed(3)})`;
      b.wn.setAttribute('transform', `matrix(1 0 ${lag.toFixed(3)} ${sy.toFixed(3)} 0 0)`);                 // wings beat by squashing about the shoulder
      b.wf.setAttribute('transform', `matrix(1 0 ${(-lag * .6).toFixed(3)} ${(sy * .9).toFixed(3)} 0 0)`);
      const dn = sy < 0; if (dn !== b.dn) { b.dn = dn; b.wn.setAttribute('fill', dn ? 'url(#bird-under)' : 'url(#bird-wing)'); }   // the underside is in shade
    }
  }

  const FULL = [0, 0, 1, 1], WHITE = [1, 1, 1];
  const FLAG = [.5035, 0, .562, .032];                             // where the castle's flag sits in castle.webp (u0, v0, u1, v1)
  const TINT = { near: [.8, .82, .8], l1: [.74, .77, .74], r1: [.74, .77, .74], l2: [.86, .87, .86], r2: [.9, .9, .9] }, TREE = { l1: 'pine', l2: 'oak', r1: 'spruce', r2: 'autumn' };
  function paint(L, alpha) {
    // behind the title: sky (fitted like background-size: cover) and the far mountains
    LW.begin();
    const r = L.rect.sky;
    if (r) {
      const ta = (tex.skyL.w || 1536) / (tex.skyL.h || 864), ra = r.w / r.h; let u0 = 0, v0 = 0, u1 = 1, v1 = 1;
      if (ra > ta) { v0 = (1 - ta / ra) / 2; v1 = 1 - v0; } else { u0 = (1 - ra / ta) / 2; u1 = 1 - u0; }
      LW.quad(tex.skyL, r, L.cmd.sky, [u0, v0, u1, v1], WHITE, alpha);
    }
    if (L.rect.mount) LW.quad(tex.mntL, L.rect.mount, L.cmd.mount, FULL, WHITE, alpha * .96);
    LW.end();
    // in front of the title: hills, castle, the framing trees, mist
    g2.clear(g2.COLOR_BUFFER_BIT); LP.begin();
    for (const k of ['hills', 'castle', 'near', 'l1', 'l2', 'r1', 'r2', 'm1', 'm2']) {
      const rc = L.rect[k], c = L.cmd[k]; if (!rc || !c || c.o * alpha < .003) continue;
      const t = k === 'castle' ? ftex.castle : k[0] === 'm' ? ftex.mist : TREE[k] ? ftex[TREE[k]] : ftex.hills;
      LP.quad(t, rc, c, FULL, TINT[k] || WHITE, alpha * c.o, k === 'castle' && !REDUCED ? FLAG : null);
    }
    LP.end();
  }

  /* ═════════ what falls through the air ═════════
     Golden motes in summer, rain in the monsoon, leaves in autumn, snow in winter, petals when spring comes back.
     Drawn on a 2D canvas over the forest; every flake's place is worked out from the clock, so nothing is stored. */
  const fx = $('#fx'), fxc = fx && fx.getContext('2d'), raysEl = $('.rays');
  const FXR = mulberry(23), FXP = Array.from({ length: 170 }, () => [FXR(), FXR(), FXR(), FXR()]);   // x, y, depth, phase
  const LEAF = ['#e9a23b', '#d9642a', '#c2402a', '#f0c060', '#b5512a'], PETAL = ['#ffd3dc', '#f7b6c6', '#fff0f2'];
  let fxDrawn = false, raysOp = -1;
  function weather(sea, on) {
    const w = k => Math.max(0, 1 - Math.abs(sea - k));
    const ro = +(.26 * (1 - w(2) - w(4) * .6)).toFixed(3); if (raysEl && ro !== raysOp) { raysOp = ro; raysEl.style.opacity = ro; }   // no sunbeams in the rain
    if (!fxc) return;
    const W = fx.width, Hh = fx.height, u = Hh / 800, few = PHONE() ? .6 : 1, fr = x => x - Math.floor(x), t = time;
    if (fxDrawn) { fxc.clearRect(0, 0, W, Hh); fxDrawn = false; }
    if (!on || REDUCED) return;
    const each = (n, k, fn) => { const m = Math.round(n * few * Math.min(1, k * 1.4)); for (let i = 0; i < m; i++) fn(FXP[i], i); if (m) fxDrawn = true; };
    const blade = (x, y, s, rot, flip, col, a) => {                 // a leaf or a petal, tumbling
      fxc.save(); fxc.translate(x, y); fxc.rotate(rot); fxc.scale(1, .3 + .7 * Math.abs(flip)); fxc.globalAlpha = a; fxc.fillStyle = col;
      fxc.beginPath(); fxc.moveTo(-s, 0); fxc.quadraticCurveTo(0, -s * .8, s, 0); fxc.quadraticCurveTo(0, s * .8, -s, 0); fxc.fill(); fxc.restore();
    };
    let k = w(1);
    if (k > .02) { fxc.fillStyle = '#fff3b8'; each(26, k, ([x, y, d, ph]) => {
      fxc.globalAlpha = k * (.2 + .6 * (.5 + .5 * Math.sin(t * (1.2 + d) + ph * 30)));
      fxc.beginPath(); fxc.arc(fr(x + Math.sin(t * .3 + ph * 9) * .03 + t * .004 * (d - .5)) * W, fr(y - t * (.008 + d * .012)) * Hh, (1.2 + d * 2.2) * u, 0, 6.283); fxc.fill(); }); }
    k = w(2);
    if (k > .02) { fxc.strokeStyle = '#eef6ff'; fxc.lineCap = 'round'; each(150, k, ([x, y, d]) => {
      const yy = fr(y + t * (1.5 + d * 1.5)) * 1.15 - .08, xx = (x * 1.16 - yy * .13) * W, len = (16 + d * 30) * u;
      fxc.globalAlpha = k * (.12 + d * .3); fxc.lineWidth = (.7 + d * .9) * u; fxc.beginPath(); fxc.moveTo(xx, yy * Hh); fxc.lineTo(xx - len * .13, yy * Hh + len); fxc.stroke(); }); }
    k = w(3);
    if (k > .02) each(34, k, ([x, y, d, ph], i) => blade(fr(x + t * .02 + Math.sin(t * (.6 + d * .5) + ph * 20) * .035) * W, (fr(y + t * (.05 + d * .07)) * 1.1 - .05) * Hh,
      (5 + d * 9) * u, t * (.8 + ph) + ph * 40, Math.sin(t * (1.1 + d) + ph * 12), LEAF[i % LEAF.length], k * (.55 + d * .4)));
    k = w(4);
    if (k > .02) { fxc.fillStyle = '#fff'; each(120, k, ([x, y, d, ph]) => {
      fxc.globalAlpha = k * (.35 + d * .6);
      fxc.beginPath(); fxc.arc(fr(x + Math.sin(t * (.4 + d * .4) + ph * 20) * .02 + t * .006) * W, (fr(y + t * (.035 + d * .075)) * 1.06 - .03) * Hh, (1 + d * 2.6) * u, 0, 6.283); fxc.fill(); }); }
    k = w(5);
    if (k > .02) each(22, k, ([x, y, d, ph], i) => blade(fr(x + t * .015 + Math.sin(t * (.5 + d * .4) + ph * 20) * .04) * W, (fr(y + t * (.03 + d * .04)) * 1.1 - .05) * Hh,
      (3 + d * 4.5) * u, t * (.6 + ph) + ph * 40, Math.sin(t * (.9 + d) + ph * 12), PETAL[i % PETAL.length], k * (.6 + d * .35)));
    fxc.globalAlpha = 1;
  }

  /* ═════════ cues ═════════ */
  function show(el, p, a, b, base = '', dy = 26) {
    const i = sm(a, a + .06, p), o = 1 - sm(b - .06, b, p), op = i * o;
    el.style.opacity = op.toFixed(3); el.style.visibility = op < .004 ? 'hidden' : 'visible';
    el.style.transform = `${base} translate3d(0,${((1 - i) * dy - (1 - o) * dy).toFixed(1)}px,0)`;
  }
  const FACT = { lead: [[.28, .93], [.27, .93]], problem: [[.42, .93], [.31, .93]], solution: [[.53, .93], [.31, .93]], impact: [[.64, .93], [.34, .93]], cta: [[.74, .93], [.37, .93]] };
  function room(R, r) {
    const ph = PHONE();
    // a phone's room is a page: the column (screenshot, words, links) is taller than the screen and slides up as the scroll goes on,
    // at close to the finger's own pace, with a short rest at the top and at the links. A column that fits is set a little down instead.
    let pan = 0, lift = 0;
    if (ph && R.col.offsetHeight) {
      const over = R.col.offsetTop + R.col.offsetHeight + 30 - VH;
      if (over > 0) { const span = Math.min(.44, over / (ROOM_LEN * H * .8)), r0 = .42 + (.44 - span) * .3; pan = over * clamp((r - r0) / span); }
      else lift = -over * .4;
    }
    R.wrap.style.transform = R.col.style.transform = ph ? `translate3d(0,${(lift - pan).toFixed(1)}px,0)` : '';
    show(R.no, r, .05, .95, pan ? `translate3d(0,${(-pan).toFixed(1)}px,0)` : '');
    // the name fills the room first, then steps back for the work
    const ti = sm(.03, .1, r), tq = sm(.2, .3, r);
    R.title.style.opacity = (ti * (1 - tq)).toFixed(3);
    R.title.style.transform = `translate3d(0,${(-tq * 9 * H / 100).toFixed(1)}px,0) scale(${(lerp(1.16, 1, ti) - tq * .06).toFixed(4)})`;
    R.title.style.visibility = ti * (1 - tq) < .004 ? 'hidden' : 'visible';
    // the product: tilts in from below, turns slowly while you read, then rushes past
    const e = sm(.2, .42, r), x = sm(.9, .985, r), hold = clamp((r - .42) / .48), k = ph ? .45 : 1;
    const ry = (lerp(-32, -10, e) + hold * 17) * k, rxx = (lerp(18, 5, e) - hold * 3) * k;
    const ty = (1 - e) * (ph ? 9 : 48) * H / 100 + (REDUCED ? 0 : Math.sin(time * .9) * 5), sc = lerp(.7, 1, e) * (1 + x * .9);
    R.shot.style.opacity = (e * (1 - x)).toFixed(3);
    R.shot.style.transform = `translate3d(0,${ty.toFixed(1)}px,0) rotateX(${rxx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
    for (const key in FACT) { const [d, m] = FACT[key], [a, b] = ph ? m : d; show(R.facts[key], r, a, b, '', 22); }
  }

  /* ═════════ ambient sound ═════════
     Off until asked for. Morning birds in spring and summer, thinner in autumn,
     almost gone in winter; rain only in the monsoon (and, softer, inside the
     room it leads to); a little morning again at the castle. Volumes ride the scroll and cross-fade. Web Audio
     gains, because iOS ignores HTMLAudioElement.volume. */
  const sndBtn = $('#sound'), SND = { birds: { src: ASSETS + 'sounds/morning-birds.mp3', max: .55 }, rain: { src: ASSETS + 'sounds/river-rainforest.mp3', max: .3 } };
  let sndOn = false, actx = null, sndBuilt = false;
  function sndBuild() {
    sndBuilt = true; const AC = window.AudioContext || window.webkitAudioContext; try { if (AC) actx = new AC(); } catch (e) { actx = null; }
    for (const k in SND) {
      const o = SND[k], el = new Audio(o.src); el.loop = true; el.preload = 'auto'; o.el = el; o.v = 0;
      if (actx) { o.gain = actx.createGain(); o.gain.gain.value = 0; actx.createMediaElementSource(el).connect(o.gain).connect(actx.destination); } else el.volume = 0;
    }
  }
  function sndSet(on) {
    sndOn = on; if (on && !sndBuilt) sndBuild();
    if (on) { if (actx && actx.state === 'suspended') actx.resume(); for (const k in SND) SND[k].el.play().catch(() => {}); }   // inside the click, so autoplay rules allow it
    sndBtn.classList.toggle('on', on); sndBtn.setAttribute('aria-pressed', String(on)); sndBtn.setAttribute('aria-label', 'Ambient sound: ' + (on ? 'on' : 'off'));
  }
  sndBtn.addEventListener('click', () => sndSet(!sndOn));
  window.__journeySound = () => ({ on: sndOn, birds: +(SND.birds.v || 0).toFixed(3), rain: +(SND.rain.v || 0).toFixed(3), playing: sndBuilt ? [!SND.birds.el.paused, !SND.rain.el.paused] : [], ctx: actx ? actx.state : 'none' });   // for checking the mix from the console
  function sound(s, p, dt) {
    if (!sndBuilt) return;
    let b = 0, r = 0;
    if (sndOn && !document.hidden) {
      // the season you hear: on a walk, the one you stand in; in a room, the one you came from, giving way to the next as you leave
      const room_ = s.type === 'room', sea = room_ ? s.i + sm(.8, 1, p) : s.type === 'walk' ? camSeason(camZ) : s.type === 'finale' ? 5 : 0;
      const w = k => Math.max(0, 1 - Math.abs(sea - k));
      r = w(2) * (room_ ? .55 : 1);                                  // rain: only in the monsoon
      b = (w(0) + w(1) * .75 + w(3) * .45 + w(4) * .15 + w(5) * .75) * (room_ ? .3 : s.type === 'finale' ? .6 : 1);   // birds: full in spring, thinner as the year cools, far off inside a room
    }
    for (const [k, target] of [['birds', b], ['rain', r]]) {
      const o = SND[k]; o.v += (target * o.max - o.v) * (1 - Math.exp(-dt * 1.5));
      if (o.gain) o.gain.gain.value = o.v; else o.el.volume = clamp(o.v);
      if (o.v < .003 && !sndOn && !o.el.paused) o.el.pause();
    }
  }
  document.addEventListener('visibilitychange', () => { if (sndOn && sndBuilt && !document.hidden) for (const k in SND) SND[k].el.play().catch(() => {}); });

  /* ═════════ frame ═════════ */
  const rootEl = document.documentElement; let arriving = rootEl.classList.contains('arrive'), arriveN = 0;
  const land = () => { if (arriving) { arriving = false; rootEl.classList.remove('arrive'); } };
  if (arriving) setTimeout(land, 3000);
  let finShown = false, enterK = REDUCED ? 1 : 0, enterAt = 0, lastNow = performance.now(), camZ = 0, activeRoom = -1;
  function frame(now) {
    if (vhDirty) { vhDirty = false; resizeGL(); measureLayers(LF); measureLayers(LE); }
    const dt = Math.min(.1, (now - lastNow) / 1000); lastNow = now; time += dt;
    if (enterK < 1 && enterAt) { const e = clamp((now - enterAt) / 1900); enterK = 1 - Math.pow(1 - e, 3); }
    // chapter jumps: fade to mist, move, fade back
    if (jumpDir === 1) { jumpK = Math.min(1, jumpK + dt * 4.5); if (jumpK >= 1) { window.scrollTo(0, Math.round(jumpTo * H)); measure(); tt = t; jumpDir = -1; } }
    else if (jumpDir === -1) { jumpK = Math.max(0, jumpK - dt * 2.6); if (jumpK <= 0) jumpDir = 0; }
    tt = REDUCED ? t : tt + (t - tt) * (1 - Math.exp(-dt * 5.5)); if (Math.abs(t - tt) < 1e-4) tt = t;
    mouse.x += (mouse.tx - mouse.x) * (1 - Math.exp(-dt * 4)); mouse.y += (mouse.ty - mouse.y) * (1 - Math.exp(-dt * 4));

    const s = segAt(tt), p = clamp((tt - s.a) / s.len);
    let fl = 0, flC = null, vl = 0, worldOn = true, room_i = -1, frontOp = 0, finOn = false;

    let painted = null, forest = false;
    if (s.type === 'front') {
      camZ = 0; frontOp = 1 - sm(.78, 1, p);
      dolly(LF, p, 1, enterK); painted = LF; forest = p > .6;
    } else if (s.type === 'walk') {
      camZ = lerp(s.from, s.to, s.next != null ? p * (1 + .25 * p * p) / 1.25 : p);       // a touch faster into the gate
      if (s.prev != null) { const k = 1 - sm(0, .14, p); if (k > fl) { fl = k; flC = PROJECTS[s.prev].c; } }
      if (s.next != null) { const k = sm(.9, 1, p); if (k > fl) { fl = k; flC = PROJECTS[s.next].c; } }
      if (s.last) vl = sm(.8, .98, p);
      forest = true;
    } else if (s.type === 'room') {
      room_i = s.i; camZ = GATE[s.i] + PAST; flC = PROJECTS[s.i].c;
      fl = Math.max(1 - sm(0, .1, p), sm(.94, 1, p));
      worldOn = false; room(roomEls[s.i], p);
    } else {                                                        // finale: the dolly, run backwards
      camZ = ZEND; finOn = true; worldOn = false; vl = 1 - sm(0, .22, p); frontOp = 1;
      dolly(LE, 1 - sm(0, .8, p), .6); painted = LE;
      show(endEl, p, .62, 1.2, 'translateX(-50%)', 30);
    }

    front.style.visibility = s.type === 'front' ? 'visible' : 'hidden';
    if (!glOK) front.style.opacity = frontOp.toFixed(3);
    if (finOn !== finShown) { finShown = finOn; finale.style.visibility = finOn ? 'visible' : 'hidden'; if (!finOn) endEl.style.visibility = 'hidden'; }
    if (room_i !== activeRoom) { roomEls.forEach((R, i) => R.el.classList.toggle('on', i === room_i)); activeRoom = room_i; tint(PROJECTS[room_i] ? PROJECTS[room_i].c : ''); }
    for (const c of CUES) {
      if (c.seg === s) { const [a, b] = PHONE() ? c.m : c.d; show(c.el, p, a, b, c.base); }
      else if (c.el.style.visibility !== 'hidden') { c.el.style.opacity = 0; c.el.style.visibility = 'hidden'; }
    }
    if (flC) flash.style.setProperty('--c', flC);
    flash.style.opacity = fl.toFixed(3);
    veil.style.opacity = Math.max(vl, jumpK).toFixed(3);
    cueEl.style.opacity = (1 - sm(.02, .12, tt)).toFixed(3);
    bar.style.transform = `scaleX(${(tt / TOTAL).toFixed(4)})`;
    steps(s, p);
    setTab(tt < introWalk.a * .85 ? 'front' : tt < firstRoom.a - .25 ? 'about' : tt < lastWalk.a + lastWalk.len * .55 ? 'work' : 'finale');
    // the forest, then (in the valley and at the castle) the painted layers over it
    canvas.style.visibility = forest || painted ? 'visible' : 'hidden';
    fore.style.visibility = painted ? 'visible' : 'hidden';
    if (glOK) {
      if (forest && ready) drawWorld(camZ); else if (painted) gl.clear(gl.COLOR_BUFFER_BIT);
      if (painted) paint(painted, frontOp);
    }
    weather(camSeason(camZ), forest && glOK && ready && s.type === 'walk');
    birds(painted && painted.cmd.birds, frontOp);
    // 17 → 18: the changing digits roll up once the stats have arrived
    const sv = statsEl.style.visibility !== 'hidden' && +statsEl.style.opacity > .45;
    if (sv && !rollAt) rollAt = now; else if (!sv && +statsEl.style.opacity < .05) rollAt = 0;
    rolls.forEach((u, i) => { const e = rollAt ? clamp((now - rollAt - 250 - i * 110) / 900) : 0, k = REDUCED ? (rollAt ? 1 : 0) : 1 - Math.pow(1 - e, 4); u.style.transform = `translate3d(0,${(-k * 50).toFixed(2)}%,0)`; });
    sound(s, p, dt);
    if (arriving && (ready || !glOK) && ++arriveN > 2) land();        // the cover lifts on a finished frame
    requestAnimationFrame(frame);
  }

  /* ═════════ go ═════════ */
  layout();
  {                                                                 // back from a case study: land in that gateway's room, or on the path to the next one
    const m = /^#(gate|to)-([1-5])$/.exec(location.hash), rm = SEG.filter(x => x.type === 'room'); let at = null;
    if (m && m[1] === 'gate') at = rm[m[2] - 1].a + rm[m[2] - 1].len * .84;
    else if (m) { const w = SEG.find(x => x.type === 'walk' && x.next === m[2] - 1); at = w.a + w.len * (w.intro ? .82 : .16); }
    else if (location.hash === '#castle') at = lastWalk.a + lastWalk.len * .16;
    if (at != null) { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; window.scrollTo(0, Math.round(at * H)); measure(); tt = t; }
  }
  if (glOK) initGL();
  const enter = () => { if (!enterAt) enterAt = performance.now() + 150; };
  if (document.readyState === 'complete') enter(); else addEventListener('load', enter);
  setTimeout(enter, 2500);
  document.fonts && document.fonts.ready.then(placePill);
  requestAnimationFrame(frame);
})();
