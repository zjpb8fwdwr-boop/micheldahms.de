// One camera move through the whole page. Every [data-scene] is a full screen on one axis into the depth: what is done flies
// past the camera, what comes next arrives from far away. One flight is different: on the showreel's MacBook somebody presses
// Command-Tab, the whole display switches to the next scene, and the camera goes into that display until it is the page.
// One gesture is one scene, however short or hard it was: a swipe, a push on the trackpad, a turn of the wheel, a key. The
// next one counts once the scene has arrived, and what is left of a push (a trackpad runs on for a second) is ignored. Where a
// scene does not fit on the screen (phones held sideways, small windows) the page scrolls as usual and the sections only come
// and go in depth.
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, root = document.documentElement, main = document.querySelector('main.home');
  const S = [...document.querySelectorAll('[data-scene]')].map(el => ({el, name: el.dataset.scene, body: el.querySelector(':scope > .srstick') || el}));
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), part = (x, a, b) => clamp((x - a) / (b - a)), soft = x => x * x * (3 - 2 * x);
  const api = window.scenes = {on: false, off: () => false, reel: () => 0, came: () => 1, rest: () => null, ready: () => false, hurry: () => {}, hear: () => {}, away: () => 0, blur: 0};   // ready, hurry: reel.js, the lid; hear: its sound
  if (still || !S.length) return;

  // lengths in screens: how long a scene stays, and the flight to the next one
  const touch = matchMedia('(pointer: coarse)').matches, FLY = {hero: .8, showreel: 1, skills: .8, app: .8};
  let end = 0;
  S.forEach((s, i) => { s.a = i ? S[i - 1].d : -1; s.b = i ? S[i - 1].e : 0; s.c = 0; });
  S.forEach((s, i) => { const p = S[i - 1]; s.a = p ? p.c : -1; s.b = p ? p.d : 0; s.c = s.b; s.d = s.c + (FLY[s.name] || .9); end = s.c; });   // arrives a..b, leaves c..d

  let vw = 0, vh = 0;

  // ---- the flight
  const put = (s, i, o) => {   // i: arrived 0..1, o: gone 0..1
    if (i < .01) i = 0; if (i > .997) i = 1; if (o < .003) o = 0; if (o > .99) o = 1;   // positions are whole pixels
    const off = i <= 0 || o >= 1;
    if (s.off !== off) { s.off = off; s.el.classList.toggle('off', off); s.el.inert = false; dispatchEvent(new Event('scene')); }
    if (off && s.was) return; s.was = off;
    const st = s.body.style, page = !plain && (s.name === 'showreel' ? o > 0 : s.name === 'skills' && i < 1);
    if (page) return;   // dive() does this one
    s.el.style.setProperty('--in', i.toFixed(4)); s.el.style.setProperty('--out', o.toFixed(4));
    if (s.name === 'hero') { st.opacity = 1 - part(o, .45, .95); return; }
    const z = i < 1 ? 1 / (1 + Math.pow(1 - i, 1.6) * 1.9) : 1 / (1 - Math.pow(o, 1.5) * .5);
    const scale = z * s.k * (s.name === 'showreel' ? 1 + .035 * push : 1);
    st.transform = Math.abs(scale - 1) < .0005 ? '' : `scale(${scale.toFixed(4)})`;
    st.opacity = i < 1 ? soft(part(i, .22, .85)) : o > 0 ? 1 - soft(part(o, .06, .6)) : '';
  };

  // ---- through the MacBook: Command-Tab on its display, the scene on it is the real one, only smaller and cut
  // to the display; display and scene grow together until the display is as large as the screen
  const by = n => S.find(s => s.name === n), reel = by('showreel'), next = by('skills'), lap = reel.el.querySelector('.lap'), desk = lap.querySelector('.desk');
  let diving = false, plain = false, spread = 0, covered = false, box = null;
  const vars = new Map(), tell = (el, k, v) => { if (vars.get(k) !== v) { vars.set(k, v); el.style.setProperty(k, v); } };   // only what changed
  const cover = c => { if (c !== covered) { covered = c; dispatchEvent(new Event('scene')); } };   // the video behind the new tab rests
  const dive = x => {
    const on = !plain && x > .003 && x < .99;
    if (!on) {
      if (diving) { diving = false; api.blur = 0; reel.el.style.setProperty('--head', 1); cover(false); lap.classList.remove('switching'); reel.body.style.transformOrigin = ''; next.body.style.clipPath = ''; next.el.style.setProperty('--fit', next.k.toFixed(4)); spread = 0; reel.was = next.was = undefined; show(); }   // --fit anew each time: Safari otherwise lets the running strips out of the window from the second flight on
      return;
    }
    if (!diving) {
      diving = true; vars.clear(); box = {W: lap.clientWidth, H: lap.clientHeight, lx: lap.offsetLeft, ly: lap.offsetTop, ox: reel.body.offsetLeft, oy: reel.body.offsetTop, lh: Math.max(innerHeight, vh)}; lap.classList.add('switching'); reel.body.style.transformOrigin = '0 0';
      [reel, next].forEach((s, n) => { const h = s.el.querySelector('h2'); desk.querySelectorAll('.task em')[n].textContent = (n ? h.firstChild : h).textContent.trim().replace(/\.$/, ''); });
    }
    // where the window is in the section's own coordinates, with whatever reel.js does to the laptop right now
    const m = new DOMMatrixReadOnly(lap.style.transform || 'none'), n = k => parseFloat(lap.style.getPropertyValue(k)) / 100, {W, H, ox, oy} = box;
    const st = reel.body, k0 = m.a, dw = n('--sw') * W * k0, dh = n('--sh') * H * k0;
    const bx = box.lx + m.e + k0 * n('--sx') * W + dw / 2, by0 = box.ly + m.f + k0 * n('--sy') * H + dh / 2, rw = dw, rh = dh;
    const cw = vw, ch = 2 * (box.lh - vh / 2), Z = Math.max(cw / rw, ch / rh) * 1.01;   // the window covers the screen
    const k = .5 - .5 * Math.cos(Math.PI * part(x, 0, .975)), z = Math.pow(Z, k), along = (z - 1) / (Z - 1);
    const X = ox + bx + (vw / 2 - ox - bx) * along, Y = oy + by0 + (vh / 2 - oy - by0) * along, w = rw * z, h = rh * z;
    st.style.transform = `translate(${(X - ox - z * bx).toFixed(2)}px,${(Y - oy - z * by0).toFixed(2)}px) scale(${z.toFixed(5)})`;
    st.style.opacity = 1 - soft(part(x, .92, .985));
    // the display: the app switcher comes up, the selection jumps to the next app, the display switches
    const open = soft(part(x, .345, .385));
    tell(desk, '--hud', (soft(part(x, .03, .09)) * (1 - soft(part(x, .335, .375)))).toFixed(3)); tell(desk, '--pick', soft(part(x, .2, .245)).toFixed(3));
    tell(lap, '--open', open.toFixed(4)); cover(open >= 1);
    // the laptop goes out of focus from the moment the camera sets off, the headline beside it leaves; the display stays sharp
    const f = part(x, .015, .46), s1 = soft(part(f, 0, .42)), s2 = soft(part(f, .3, 1));
    tell(lap, '--sharp', (1 - s1).toFixed(3)); tell(lap, '--soft1', (s1 * (1 - s2)).toFixed(3)); tell(lap, '--soft2', (s1 * s2).toFixed(3)); api.blur = f;
    tell(reel.el, '--head', (1 - soft(part(f, .2, .85))).toFixed(3));
    // the scene on the display
    const fill = Math.max(rw / vw, rh / vh), c = Math.pow(fill, 1 - k);
    if (!spread) {   // the scene's strips reach both edges of the window, which is wider than the screen in relation
      for (let q = 0; q <= 1; q += .05) spread = Math.max(spread, rw * Math.pow(Z, q) / Math.pow(fill, 1 - q) / vw * (q < .999 && rw * Math.pow(Z, q) < vw * 1.02 ? 1 : 0));
      spread = Math.max(1, spread); next.el.style.setProperty('--fit', (next.k / spread).toFixed(4));
      box.eh = next.body.offsetHeight; box.ew = next.body.offsetWidth;
    }
    const {eh, ew} = box, tall = next.tall * next.k * c, down = Math.max(0, (tall + 26 * c - h) / 2);
    const px = X - vw / 2, py = Y - vh / 2 + down, s = c * next.k, b = next.body.style;
    b.transform = `translate(${px.toFixed(2)}px,${py.toFixed(2)}px) scale(${s.toFixed(5)})`; b.opacity = open.toFixed(3);
    const l = (ew - w / s) / 2, t = eh / 2 - (h / 2 + down) / s, u = eh / 2 - (h / 2 - down) / s;
    b.clipPath = `inset(${t.toFixed(1)}px ${l.toFixed(1)}px ${u.toFixed(1)}px ${l.toFixed(1)}px)`;
    tell(next.el, '--in', (.6 + .4 * part(x, .34, .55)).toFixed(4));
  };
  api.follow = () => { if (diving) dive(part(y, reel.c, reel.d)); };   // the laptop moved by itself

  // ---- nobody rushes past the showreel: on the first visit the way on opens once the lid is up and the video has run for a
  // moment. Pushing on before that meets a soft resistance, and a fine line shows how long it still takes.
  const HOLD = 2600, MOST = 5000, KEY = 'reel-seen';
  let free = !!location.hash, push = 0, strain = 0, watched = 0, stood = 0, clock = 0, patience = 2400;
  try { free = free || !!sessionStorage.getItem(KEY); } catch {}
  const line = document.createElement('div'); line.className = 'hold'; line.innerHTML = '<i></i>'; line.setAttribute('aria-hidden', 'true'); reel.el.append(line);
  const release = () => {
    if (free) return; free = true; clearInterval(clock); try { sessionStorage.setItem(KEY, '1'); } catch {}
    line.style.setProperty('--p', 1); setTimeout(() => line.classList.remove('on'), 350); length();
  };
  const guard = () => {   // runs from the first arrival on
    if (free || clock) return; let t = performance.now();
    clock = setInterval(() => {
      const now = performance.now(), dt = Math.min(250, now - t); t = now;
      if (document.hidden || !api.on || y < reel.b - .05 || y > reel.c + .05) return;
      if (api.ready()) watched += dt; if (touch || y > reel.c - .1) stood += dt;   // pictures that never come do not lock anybody in
      const p = Math.max(watched / HOLD, stood / MOST); line.style.setProperty('--p', Math.min(1, p).toFixed(3)); if (p >= 1) { if (!api.ready()) patience = 0; release(); }
    }, 80);
  };
  let quiet = 0;
  const press = by => {
    strain = clamp(Math.max(strain, by)); line.classList.add('on'); clearTimeout(quiet); quiet = setTimeout(() => line.classList.remove('on'), 1600); wake();
  };
  const length = () => { main.style.height = !api.on ? '' : touch ? `calc(${(end * vh).toFixed(1)}px + 100lvh)` : ((free ? end : reel.c) + 1) * vh + 'px'; };   // mouse: until then the page simply ends here

  let y = 0, last = 0, raf = 0, pace = 0, waiting = 0;
  const show = () => { S.forEach(s => put(s, part(y, s.a, s.b), s.name === 'contact' ? 0 : part(y, s.c, s.d))); dive(part(y, reel.c, reel.d)); api.hear(); };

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
    raf = 0; const dt = Math.min(50, now - last), at = scrollY / vh; last = now; const goal = at;
    let step = (goal - y) * (1 - Math.exp(-dt / 85));
    if (api.on && !plain) {   // nobody switches apps on a closed laptop: whoever is early sees the lid open first, quickly
      const edge = y <= reel.c && goal > reel.c && y + step > reel.c ? reel.c : y >= reel.d && goal < reel.d && y + step < reel.d ? reel.d : -1;
      if (edge < 0 || api.ready()) waiting = 0;
      else {
        waiting = waiting || now; api.hurry();
        if (now - waiting < patience) { y = edge; pace = 0; show(); wake(); return; }
        plain = true; waiting = 0;   // its pictures are still on their way: the plain flight
      }
    }
    if (api.on && !plain && y + step > reel.c + .002 && y + step < reel.d - .002) {   // Command-Tab takes its time, however fast the swipe was
      const top = (reel.d - reel.c) / (Math.abs(goal - y) > reel.d - reel.c + .5 ? 700 : 1850);
      pace = Math.min(top, pace + top * dt / 80); step = clamp(step, -pace * dt, pace * dt);
    } else pace = 0;
    y += step; if (Math.abs(goal - y) < .0006) y = goal;
    if (!free && api.on && y > reel.b - .05) guard();
    if (!fingers) strain *= Math.exp(-dt / 170); push += (strain - push) * (1 - Math.exp(-dt / 80)); if (strain + push < .003) strain = push = 0;
    if (plain && (y <= reel.c || y >= reel.d)) plain = false;
    api.on ? show() : flow();
    if (y !== goal || push || strain) wake();
  };
  const wake = () => { if (!raf) { if (performance.now() - last > 100) last = performance.now() - 16; raf = requestAnimationFrame(tick); } };

  // ---- never stay between two scenes
  let fingers = 0, tries = 0, idle = 0, glide = 0, dir = 1, prev = scrollY;
  const halt = () => { if (glide) { cancelAnimationFrame(glide); glide = 0; } };
  const out = x => 1 - Math.pow(1 - x, 3), sweep = x => soft(1 - Math.pow(1 - x, 1.5));   // after a finger: at once; after the wheel: sets off and lands gently
  const to = (target, ms, ease = out) => {
    halt(); const a = scrollY, t0 = performance.now();
    const step = now => {
      const x = clamp((now - t0) / ms); scrollTo({top: a + (target - a) * ease(x), behavior: 'instant'});
      glide = x < 1 ? requestAnimationFrame(step) : 0;
    };
    glide = requestAnimationFrame(step);
  };
  const settle = () => {
    if (!api.on || glide) return;
    // whatever moved the page other than a gesture: a reload, the scroll bar, the phone's status bar, a trackpad on an iPad
    const at = scrollY / vh, all = S.map(s => s.b), near = all.reduce((a, b) => Math.abs(b - at) < Math.abs(a - at) ? b : a), go = all.filter(b => dir > 0 ? b > at : b < at), want = Math.abs(near - at) < .06 ? near : go.length ? (dir > 0 ? Math.min(...go) : Math.max(...go)) : near;
    if (!free && want > reel.b) { press(.8); to(reel.b * vh, 500); return; }
    const top = Math.min(want * vh, root.scrollHeight - innerHeight);
    if (fingers || Math.abs(top - scrollY) < 2 || tries > 3) return;
    tries++; to(top, 500);
  };
  const rest = () => { clearTimeout(idle); idle = setTimeout(function wait() { fingers ? idle = setTimeout(wait, 150) : settle(); }, 220); };
  let since = 0, aim = 0;
  const here = () => S.reduce((m, s, i) => Math.abs(s.b - scrollY / vh) < Math.abs(S[m].b - scrollY / vh) ? i : m, 0);
  const there = () => !glide && Math.abs(scrollY / vh - y) < .12 && performance.now() - since > 550;
  if (touch) {   // the swipe: the camera gives a little with the finger, and letting go decides
    let g = null;
    const down = e => {
      fingers = e.touches.length; tries = 0;
      g = api.on && fingers === 1 && !(window.visualViewport && visualViewport.scale > 1.02) ? {x: e.touches[0].clientX, y: e.touches[0].clientY, t: e.timeStamp, dy: 0, way: 0, go: there(), from: here(), far: 0} : null;
    };
    const move = e => {
      if (!g) return; const t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
      if (!g.way && Math.hypot(dx, dy) > 5) g.way = Math.abs(dx) > Math.abs(dy) * 1.1 ? 1 : 2;   // sideways belongs to the cards
      if (g.way === 1) return; if (e.cancelable) e.preventDefault();
      if (!g.go && there()) { g.go = true; g.from = here(); g.y = t.clientY; return; }   // it arrived under the finger
      g.dy = dy; g.far = Math.abs(dy) > Math.abs(g.far) ? dy : g.far;
      if (g.go && g.way === 2 && !free && dy < 0 && S[g.from] === reel) return press(Math.min(.95, -dy / 260));
      if (g.go && g.way === 2) scrollTo({top: Math.max(0, S[g.from].b * vh - Math.sign(dy) * Math.min(Math.abs(dy) * .3, vh * .05)), behavior: 'instant'});
    };
    const up = e => {
      fingers = e.touches.length; const q = g; if (fingers) return; g = null;
      if (!q || !q.go || q.way !== 2) return rest();
      const on = !(!free && q.dy < 0 && S[q.from] === reel) && e.type === 'touchend' && Math.abs(q.dy) > 18 && Math.abs(q.dy) > Math.abs(q.far) * .6;   // taken back: stay
      aim = Math.min(S.length - 1, Math.max(0, q.from + (on ? -Math.sign(q.dy) : 0))); if (on && aim !== q.from) since = performance.now();
      to(S[aim].b * vh, aim === q.from ? 260 : 620);
    };
    addEventListener('touchstart', down, {passive: true}); addEventListener('touchmove', move, {passive: false}); ['touchend', 'touchcancel'].forEach(e => addEventListener(e, up, {passive: true}));
    if (window.visualViewport) visualViewport.addEventListener('resize', () => root.classList.toggle('zoomed', visualViewport.scale > 1.02));
  }
  const step = d => {   // one scene on or back
    const i = here(), n = Math.min(S.length - 1, Math.max(0, i + d)); if (n === i) return;
    if (d > 0 && !free && S[i] === reel) return press(.75);
    aim = n; since = performance.now(); tries = 0; to(S[n].b * vh, 820, sweep);
  };
  if (!touch) {
    let t = 0, first = 0, sum = 0, way = 0, mean = 0, pace = 0, rises = 0, peak = 0, spent = false;
    addEventListener('wheel', e => {
      if (!api.on || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.deltaY) return;   // zooming; sideways belongs to the cards
      e.preventDefault();
      const now = e.timeStamp, d = e.deltaY * (e.deltaMode === 1 ? 30 : e.deltaMode === 2 ? vh : 1), a = Math.abs(d);
      // a new push: after a pause, the other way round, or clearly stronger than what is still running out (twice in a row and
      // in speed as well: a browser that is busy for a moment adds several events up to a big one)
      const gap = now - t, speed = a / Math.min(100, Math.max(8, gap));
      rises = a > mean * 1.6 + 8 && speed > pace * 1.6 + .4 ? rises + 1 : 0;
      const fresh = (gap > 700 || gap > 160 && (a >= 40 && a >= mean * .9 || a > mean * 1.3 + 3)) || d * way < 0 && a > 4 || rises > 1 && now - first > 250;
      if (fresh) { sum = peak = 0; first = now; spent = false; }
      else if (spent && a >= peak * .8 && performance.now() - since > 1400 && there()) { sum = 0; spent = false; }   // a wheel that simply keeps turning
      t = now; way = Math.sign(d); if (fresh || !rises) { mean = fresh ? a : mean * .75 + a * .25; pace = fresh ? speed : pace * .75 + speed * .25; } if (fresh) rises = 0; peak = Math.max(peak, a); sum += d;
      if (d > 0 && !free && S[here()] === reel && there()) { spent = true; return press(strain + Math.min(.3, a / 500)); }
      if (spent || Math.abs(sum) < 4) return;
      spent = true; if (there()) step(way);
    }, {passive: false});
    addEventListener('keydown', e => {
      if (!api.on || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input,select,textarea') || e.key === ' ' && e.target.closest('button,a')) return;
      const d = {ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, ' ': e.shiftKey ? -1 : 1}[e.key], all = e.key === 'Home' ? 0 : e.key === 'End' ? S.length - 1 : -1;
      if (!d && all < 0) return; e.preventDefault(); if (!there()) return;
      if (d) step(d); else if (all && !free && here() >= S.indexOf(reel)) press(.75); else { tries = 0; since = performance.now(); to(S[all && !free ? S.indexOf(reel) : all].b * vh, 1100, sweep); }
    });
  }
  addEventListener('scroll', () => {
    if (scrollY !== prev) dir = scrollY > prev ? 1 : -1; prev = scrollY; wake();
    if (!glide) rest();
  }, {passive: true});
  addEventListener('focusin', e => {   // the keyboard reaches a scene that is not here yet: go there
    const s = api.on && e.target.matches(':focus-visible') && S.find(s => s.el.contains(e.target));
    if (s && s.b > reel.b) release();
    if (s && (scrollY / vh < s.b || scrollY / vh > s.c)) to(s.b * vh, 700);
  });

  // ---- which of the two
  const probe = document.createElement('div'); probe.className = 'probe'; main.append(probe);
  const stops = touch ? S.map(() => { const e = document.createElement('i'); e.className = 'stop'; main.append(e); return e; }) : [];
  const setup = () => {
    vw = innerWidth; vh = innerHeight;
    if (touch) vh = probe.offsetHeight || vh;   // the height with the address bar shown: nothing jumps when it goes away
    const keep = api.on && !touch && !glide ? here() : -1;
    const before = api.on; root.classList.add('scenes'); S.forEach(s => { s.body.style.transform = s.body.style.clipPath = ''; s.was = undefined; s.k = 1; });
    let fits = touch ? vh >= 430 && vw >= 320 : vw >= 900 && vh >= 560;
    if (fits) for (const s of S) if (s.name !== 'showreel' && s.name !== 'hero') {
      const kids = [...s.el.children], tall = kids.length ? kids[kids.length - 1].getBoundingClientRect().bottom - kids[0].getBoundingClientRect().top : 0;
      s.tall = tall; s.k = Math.min(1, (vh - (touch ? 36 : 56)) / tall); if (s.k < (touch && vh > vw ? .5 : .74)) fits = false; s.el.style.setProperty('--fit', s.k.toFixed(4));
    }
    api.on = fits; root.classList.toggle('scenes', fits); root.classList.toggle('flow', !fits);
    length();
    stops.forEach((e, i) => { e.style.top = fits ? (S[i].b * vh).toFixed(1) + 'px' : ''; });
    S.forEach(s => { const st = s.body.style; st.transform = st.opacity = st.transformOrigin = ''; s.el.classList.remove('off'); s.off = undefined; });
    diving = false; spread = 0; lap.classList.remove('switching'); next.body.style.clipPath = '';
    if (!fits) S.forEach(s => { const r = s.el.getBoundingClientRect(); s.top = r.top + scrollY; s.h = r.height; });
    if (fits && keep >= 0) scrollTo({top: S[keep].b * vh, behavior: 'instant'});   // another window size: the same scene
    y = scrollY / vh; last = 0; fits ? show() : flow();
    if (fits) rest();
    if (before !== fits) setTimeout(() => dispatchEvent(new Event('scroll')), 0);
  };
  api.away = () => Math.max(part(y, reel.c, reel.d), 1 - part(y, reel.a, reel.b));   // how far the camera is from the showreel, either way
  api.diving = () => diving;
  api.covered = () => covered;
  api.off = n => api.on && !!by(n).off;
  api.came = n => api.on ? part(scrollY / vh, by(n).a, by(n).b + .15) : 1;
  api.reel = () => scrollY / vh > reel.b - .35 ? 1 : 0;   // the lid opens while the laptop arrives
  api.rest = n => [by(n).b * vh, by(n).b * vh];
  setup();
  let again = 0; const later = () => { clearTimeout(again); again = setTimeout(setup, 120); };
  root.classList.toggle('snap', touch);
  let wide = innerWidth; addEventListener('resize', () => { if (api.on && !touch || innerWidth !== wide) { wide = innerWidth; later(); } });   // not for a phone's address bar
  document.fonts.ready.then(later); addEventListener('load', later);
  if ('ResizeObserver' in window) { let h = 0; new ResizeObserver(() => { if (!api.on && main.offsetHeight !== h) { h = main.offsetHeight; later(); } }).observe(main); }
})();
