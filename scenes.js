// One camera move through the whole page. Every [data-scene] is a full screen on one axis into the depth: what is done flies
// past the camera, what comes next arrives from far away. One flight is different: on the showreel's MacBook somebody presses
// Command-Tab, the next scene already stands in the window that comes up, and the camera goes into that window until the window is the page.
// Mouse and trackpad: if scrolling stops between two scenes it glides on to the next one; the wheel itself is never taken over.
// Touch: the browser's own scroll snapping, one swipe is one scene. Where a scene does not fit on the screen (phones held
// sideways, small windows) the page scrolls as usual and the sections only come and go in depth.
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, root = document.documentElement, main = document.querySelector('main.home');
  const S = [...document.querySelectorAll('[data-scene]')].map(el => ({el, name: el.dataset.scene, body: el.querySelector(':scope > .srstick') || el}));
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), part = (x, a, b) => clamp((x - a) / (b - a)), soft = x => x * x * (3 - 2 * x);
  const api = window.scenes = {on: false, off: () => false, reel: () => 0, came: () => 1, rest: () => null};
  if (still || !S.length) return;

  // lengths in screens: how long a scene stays, and the flight to the next one
  const touch = matchMedia('(pointer: coarse)').matches, REEL = 2;
  const STAY = touch ? {} : {hero: .2, showreel: 2.35, skills: .45, app: .45, contact: .05}, FLY = touch ? {hero: .8, showreel: 1, skills: .8, app: .8} : {showreel: 1.9};
  let end = 0;
  S.forEach((s, i) => { s.a = i ? S[i - 1].d : -1; s.b = i ? S[i - 1].e : 0; s.c = 0; });
  S.forEach((s, i) => { const p = S[i - 1]; s.a = p ? p.c : -1; s.b = p ? p.d : 0; s.c = s.b + (STAY[s.name] || 0); s.d = s.c + (FLY[s.name] || .9); end = s.c; });   // arrives a..b, leaves c..d

  let vw = 0, vh = 0;

  // ---- the flight
  const put = (s, i, o) => {   // i: arrived 0..1, o: gone 0..1
    if (i < .01) i = 0; if (i > .997) i = 1; if (o < .003) o = 0; if (o > .99) o = 1;   // positions are whole pixels
    const off = i <= 0 || o >= 1;
    if (s.off !== off) { s.off = off; s.el.classList.toggle('off', off); s.el.inert = false; dispatchEvent(new Event('scene')); }
    if (off && s.was) return; s.was = off;
    const st = s.body.style, page = s.name === 'showreel' ? o > 0 : s.name === 'skills' && i < 1;
    if (page) return;   // dive() does this one
    s.el.style.setProperty('--in', i.toFixed(4)); s.el.style.setProperty('--out', o.toFixed(4));
    if (s.name === 'hero') { st.opacity = 1 - part(o, .45, .95); return; }
    const z = i < 1 ? 1 / (1 + Math.pow(1 - i, 1.6) * 1.9) : 1 / (1 - Math.pow(o, 1.5) * .5);
    const scale = z * s.k;
    st.transform = Math.abs(scale - 1) < .0005 ? '' : `scale(${scale.toFixed(4)})`;
    st.opacity = i < 1 ? soft(part(i, .22, .85)) : o > 0 ? 1 - soft(part(o, .06, .6)) : '';
  };

  // ---- through the MacBook: Command-Tab on its display, the scene in the new window is the real one, only smaller and cut
  // to the window; display and scene grow together until the window is as large as the screen
  const by = n => S.find(s => s.name === n), reel = by('showreel'), next = by('skills'), lap = reel.el.querySelector('.lap'), desk = lap.querySelector('.desk');
  const SIDE = .05, TOP = .055, LOW = .055, BAR = .062, smoother = x => x * x * x * (x * (6 * x - 15) + 10);
  let diving = false, spread = 0, covered = false, box = null;
  const vars = new Map(), tell = (el, k, v) => { if (vars.get(k) !== v) { vars.set(k, v); el.style.setProperty(k, v); } };   // only what changed
  const cover = c => { if (c !== covered) { covered = c; dispatchEvent(new Event('scene')); } };   // the video behind the new tab rests
  const dive = x => {
    const on = x > .003 && x < .99;
    if (!on) {
      if (diving) { diving = false; cover(false); lap.classList.remove('switching'); reel.body.style.transformOrigin = ''; next.body.style.clipPath = ''; next.el.style.setProperty('--fit', next.k.toFixed(4)); spread = 0; reel.was = next.was = undefined; show(); }   // --fit anew each time: Safari otherwise lets the running strips out of the window from the second flight on
      return;
    }
    if (!diving) {
      diving = true; vars.clear(); box = {W: lap.clientWidth, H: lap.clientHeight, lx: lap.offsetLeft, ly: lap.offsetTop, ox: reel.body.offsetLeft, oy: reel.body.offsetTop, lh: Math.max(innerHeight, vh)}; lap.classList.add('switching'); reel.body.style.transformOrigin = '0 0';
      [reel, next].forEach((s, n) => { const h = s.el.querySelector('h2'); desk.querySelectorAll('.task em')[n].textContent = (n ? h.firstChild : h).textContent.trim().replace(/\.$/, ''); });
    }
    // where the window is in the section's own coordinates, with whatever reel.js does to the laptop right now
    const m = new DOMMatrixReadOnly(lap.style.transform || 'none'), n = k => parseFloat(lap.style.getPropertyValue(k)) / 100, {W, H, ox, oy} = box;
    const st = reel.body, k0 = m.a, dw = n('--sw') * W * k0, dh = n('--sh') * H * k0;
    const bx = box.lx + m.e + k0 * n('--sx') * W + dw / 2, by0 = box.ly + m.f + k0 * n('--sy') * H + dh * (TOP + BAR + 1 - LOW) / 2, rw = dw * (1 - 2 * SIDE), rh = dh * (1 - TOP - BAR - LOW);
    const cw = vw, ch = 2 * (box.lh - vh / 2), Z = Math.max(cw / rw, ch / rh) * 1.01;   // the window covers the screen
    const lean = clamp(Math.log(Math.max(1.04, .97 * vw / dw)) / Math.log(Z), .03, .5);   // a first small step towards the display, so that the tabs can be read
    const k = lean * soft(part(x, 0, .36)) + (1 - lean) * smoother(part(x, .47, .97)), z = Math.pow(Z, k), along = (z - 1) / (Z - 1);
    const X = ox + bx + (vw / 2 - ox - bx) * along, Y = oy + by0 + (vh / 2 - oy - by0) * along, w = rw * z, h = rh * z;
    st.style.transform = `translate(${(X - ox - z * bx).toFixed(2)}px,${(Y - oy - z * by0).toFixed(2)}px) scale(${z.toFixed(5)})`;
    st.style.opacity = 1 - soft(part(x, .92, .985));
    // the display: the app switcher comes up, the selection jumps to the next app, the switcher goes, its window opens
    const open = soft(part(x, .36, .48)), grow = .88 + .12 * open;
    tell(desk, '--hud', (soft(part(x, .03, .09)) * (1 - soft(part(x, .34, .41)))).toFixed(3)); tell(desk, '--pick', soft(part(x, .2, .245)).toFixed(3));
    tell(lap, '--open', open.toFixed(4)); cover(open >= 1);
    // the scene in the window
    const fit = Math.min(rw / vw, rh / vh), fill = Math.max(rw / vw, rh / vh), c = Math.pow(Math.min(fill, fit * 1.7), 1 - k);
    if (!spread) {   // the scene's strips reach both edges of the window, which is wider than the screen in relation
      for (let q = 0; q <= 1; q += .05) spread = Math.max(spread, rw * Math.pow(Z, q) / Math.pow(Math.min(fill, fit * 1.7), 1 - q) / vw * (q < .999 && rw * Math.pow(Z, q) < vw * 1.02 ? 1 : 0));
      spread = Math.max(1, spread); next.el.style.setProperty('--fit', (next.k / spread).toFixed(4));
      box.eh = next.body.offsetHeight; box.ew = next.body.offsetWidth;
    }
    const {eh, ew} = box, tall = next.tall * next.k * c, down = Math.max(0, (tall + 26 * c - h) / 2);
    const px = X - vw / 2, py = Y - vh / 2 + down * grow - (1 - grow) * dh * z * BAR / 2, s = c * next.k * grow, gw = w * grow, gh = h * grow, b = next.body.style;
    b.transform = `translate(${px.toFixed(2)}px,${py.toFixed(2)}px) scale(${s.toFixed(5)})`; b.opacity = part(open, 0, .45).toFixed(3);
    const l = (ew - gw / s) / 2, t = eh / 2 - (gh / 2 + down * grow) / s, u = eh / 2 - (gh / 2 - down * grow) / s;
    b.clipPath = `inset(${t.toFixed(1)}px ${l.toFixed(1)}px ${u.toFixed(1)}px ${l.toFixed(1)}px)`;
    tell(next.el, '--in', (.45 + .55 * part(x, .36, .6)).toFixed(4));
  };
  api.follow = () => { if (diving) dive(part(y, reel.c, reel.d)); };   // the laptop moved by itself

  let y = 0, last = 0, raf = 0, pace = 0;
  const show = () => { S.forEach(s => put(s, part(y, s.a, s.b), s.name === 'contact' ? 0 : part(y, s.c, s.d))); dive(part(y, reel.c, reel.d)); };

  // without the pinned flight: sections rise out of the depth at the bottom and pass by at the top
  const flow = () => S.forEach(s => {
    const top = s.top - scrollY, bottom = top + s.h, i = part(top, vh, vh * .5), o = s.name === 'contact' ? 0 : part(bottom, vh * .34, -vh * .04), st = s.body.style;
    if (s.name === 'hero') { s.el.style.setProperty('--out', part(scrollY, vh * .08, vh * .8).toFixed(4)); return; }
    if (s.name === 'showreel' && (innerWidth >= 760 || s.el.classList.contains('near'))) { st.transform = st.opacity = ''; return; }
    if (i >= 1 && o <= 0) { if (s.was !== 0) { s.was = 0; st.transform = st.opacity = ''; } return; }
    s.was = 1; st.transformOrigin = o > 0 ? '50% 100%' : '50% 0';
    st.transform = `translateY(${((1 - soft(i)) * 36).toFixed(1)}px) scale(${(i < 1 ? .86 + .14 * soft(i) : 1 + .09 * soft(o)).toFixed(4)})`; st.opacity = i < 1 ? soft(part(i, .05, .8)) : 1 - .75 * soft(o);
  });

  const tick = now => {
    raf = 0; const dt = Math.min(50, now - last), goal = scrollY / vh; last = now;
    let step = (goal - y) * (1 - Math.exp(-dt / 85));
    if (api.on && y + step > reel.c + .002 && y + step < reel.d - .002) {   // Command-Tab takes its time, however fast the swipe was
      const top = (reel.d - reel.c) / (Math.abs(goal - y) > reel.d - reel.c + .5 ? 700 : 2100);
      pace = Math.min(top, pace + top * dt / 160); step = clamp(step, -pace * dt, pace * dt);
    } else pace = 0;
    y += step; if (Math.abs(goal - y) < .0006) y = goal;
    api.on ? show() : flow();
    if (y !== goal) wake();
  };
  const wake = () => { if (!raf) { if (performance.now() - last > 100) last = performance.now() - 16; raf = requestAnimationFrame(tick); } };

  // ---- never stay between two scenes
  let fingers = 0, idle = 0, glide = 0, dir = 1, prev = scrollY;
  const halt = () => { if (glide) { cancelAnimationFrame(glide); glide = 0; } };
  const to = (target, ms) => {
    halt(); const a = scrollY, t0 = performance.now();
    const step = now => {
      const x = clamp((now - t0) / ms); scrollTo({top: a + (target - a) * (1 - Math.pow(1 - x, 3)), behavior: 'instant'});
      glide = x < 1 ? requestAnimationFrame(step) : 0;
    };
    glide = requestAnimationFrame(step);
  };
  const settle = () => {
    if (!api.on || glide) return;
    if (touch) {   // the browser snaps by itself, except when a finger stops the movement half way or a reload lands there
      const at = scrollY / vh, all = S.map(s => s.b), near = all.reduce((a, b) => Math.abs(b - at) < Math.abs(a - at) ? b : a), go = all.filter(b => dir > 0 ? b > at : b < at), want = Math.abs(near - at) < .06 ? near : go.length ? (dir > 0 ? Math.min(...go) : Math.max(...go)) : near;
      if (fingers || Math.abs(want - at) * vh < 2) return;
      scrollTo({top: Math.min(want * vh, root.scrollHeight - innerHeight), behavior: 'smooth'}); return;
    }
    const p = scrollY / vh, s = S.find(s => p > s.c + .004 && p < s.d - .004 && s !== S[S.length - 1]); if (!s) return;
    const x = part(p, s.c, s.d), on = dir > 0 ? x > .1 : x > .9, target = on ? s.d + .02 : s.c - .02;
    to(target * vh, 420 + 620 * Math.abs(target - p));
  };
  let held = false; addEventListener('pointerdown', () => { held = true; halt(); }); ['pointerup', 'pointercancel', 'blur'].forEach(e => addEventListener(e, () => { held = false; }));
  const rest = () => { clearTimeout(idle); idle = setTimeout(function wait() { (touch ? fingers : held) ? idle = setTimeout(wait, 150) : settle(); }, touch ? 220 : 130); };
  if (touch) ['touchstart', 'touchend', 'touchcancel'].forEach(e => addEventListener(e, t => { fingers = t.touches.length; if (!fingers) rest(); }, {passive: true}));
  addEventListener('wheel', e => { if (glide && Math.abs(e.deltaY) > 3) { halt(); rest(); } }, {passive: true});   // not the last breath of a trackpad's momentum
  addEventListener('keydown', () => { if (glide) { halt(); rest(); } });
  addEventListener('scroll', () => {
    if (scrollY !== prev) dir = scrollY > prev ? 1 : -1; prev = scrollY; wake();
    if (!glide) rest();
  }, {passive: true});
  addEventListener('focusin', e => {   // the keyboard reaches a scene that is not here yet: go there
    const s = api.on && e.target.matches(':focus-visible') && S.find(s => s.el.contains(e.target));
    if (s && (scrollY / vh < s.b || scrollY / vh > s.c)) to((s.b + .02) * vh, 700);
  });

  // ---- which of the two
  const probe = document.createElement('div'); probe.className = 'probe'; main.append(probe);
  const stops = touch ? S.map(() => { const e = document.createElement('i'); e.className = 'stop'; main.append(e); return e; }) : [];
  const setup = () => {
    vw = innerWidth; vh = innerHeight;
    if (touch) vh = probe.offsetHeight || vh;   // the height with the address bar shown: nothing jumps when it goes away
    const before = api.on; root.classList.add('scenes'); S.forEach(s => { s.body.style.transform = s.body.style.clipPath = ''; s.was = undefined; s.k = 1; });
    let fits = touch ? vh >= 430 && vw >= 320 : vw >= 900 && vh >= 560;
    if (fits) for (const s of S) if (s.name !== 'showreel' && s.name !== 'hero') {
      const kids = [...s.el.children], tall = kids.length ? kids[kids.length - 1].getBoundingClientRect().bottom - kids[0].getBoundingClientRect().top : 0;
      s.tall = tall; s.k = Math.min(1, (vh - (touch ? 36 : 56)) / tall); if (s.k < (touch && vh > vw ? .5 : .74)) fits = false; s.el.style.setProperty('--fit', s.k.toFixed(4));
    }
    api.on = fits; root.classList.toggle('scenes', fits); root.classList.toggle('flow', !fits);
    main.style.height = !fits ? '' : touch ? `calc(${(end * vh).toFixed(1)}px + 100lvh)` : (end + 1) * vh + 'px';
    stops.forEach((e, i) => { e.style.top = fits ? (S[i].b * vh).toFixed(1) + 'px' : ''; });
    S.forEach(s => { const st = s.body.style; st.transform = st.opacity = st.transformOrigin = ''; s.el.classList.remove('off'); s.off = undefined; });
    diving = false; spread = 0; lap.classList.remove('switching'); next.body.style.clipPath = '';
    if (!fits) S.forEach(s => { const r = s.el.getBoundingClientRect(); s.top = r.top + scrollY; s.h = r.height; });
    y = scrollY / vh; last = 0; fits ? show() : flow();
    if (fits && touch) rest();
    if (before !== fits) setTimeout(() => dispatchEvent(new Event('scroll')), 0);
  };
  api.diving = () => diving;
  api.covered = () => covered;
  api.off = n => api.on && !!by(n).off;
  api.came = n => api.on ? part(scrollY / vh, by(n).a, by(n).b + .15) : 1;
  api.reel = () => part(scrollY / vh, by('showreel').b - .3, by('showreel').b - .3 + REEL);
  api.rest = n => [(by(n).b + .01) * vh, (by(n).c - .01) * vh];
  setup();
  let again = 0; const later = () => { clearTimeout(again); again = setTimeout(setup, 120); };
  root.classList.toggle('snap', touch);
  let wide = innerWidth; addEventListener('resize', () => { if (api.on && !touch || innerWidth !== wide) { wide = innerWidth; later(); } });   // not for a phone's address bar
  document.fonts.ready.then(later); addEventListener('load', later);
  if ('ResizeObserver' in window) { let h = 0; new ResizeObserver(() => { if (!api.on && main.offsetHeight !== h) { h = main.offsetHeight; later(); } }).observe(main); }
})();
