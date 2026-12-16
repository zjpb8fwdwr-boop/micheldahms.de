// One camera move through the whole page. Every [data-scene] is a full screen on one axis into the depth: what is done flies
// past the camera, what comes next arrives from far away, and the showreel's display is flown through.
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
  const STAY = touch ? {} : {hero: .2, showreel: 2.35, skills: .45, app: .45, contact: .05}, FLY = touch ? {hero: .8, showreel: .8, skills: .8, app: .8} : {showreel: 1.05};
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
    const st = s.body.style, near = s.name === 'showreel';
    s.el.style.setProperty('--in', i.toFixed(4)); s.el.style.setProperty('--out', o.toFixed(4));
    if (s.name === 'hero') { st.opacity = 1 - part(o, .45, .95); return; }
    const z = i < 1 ? 1 / (1 + Math.pow(1 - i, 1.6) * 1.9) : near ? 1 / (1 - soft(o) * .74) : 1 / (1 - Math.pow(o, 1.5) * .5);
    const scale = z * s.k;
    st.transform = Math.abs(scale - 1) < .0005 ? '' : `scale(${scale.toFixed(4)})`;
    st.opacity = i < 1 ? soft(part(i, .22, .85)) : o > 0 ? 1 - soft(near ? part(o, .42, .95) : part(o, .06, .6)) : '';
  };
  let y = 0, last = 0, raf = 0;
  const show = () => S.forEach(s => put(s, part(y, s.a, s.b), s.name === 'contact' ? 0 : part(y, s.c, s.d)));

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
    y += (goal - y) * (1 - Math.exp(-dt / 85)); if (Math.abs(goal - y) < .0006) y = goal;
    api.on ? show() : flow();
    if (y !== goal) wake();
  };
  const wake = () => { if (!raf) { if (performance.now() - last > 100) last = performance.now() - 16; raf = requestAnimationFrame(tick); } };

  // ---- never stay between two scenes
  let idle = 0, glide = 0, dir = 1, prev = scrollY;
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
    if (!api.on || touch || glide) return;
    const p = scrollY / vh, s = S.find(s => p > s.c + .004 && p < s.d - .004 && s !== S[S.length - 1]); if (!s) return;
    const x = part(p, s.c, s.d), on = dir > 0 ? x > .1 : x > .9, target = on ? s.d + .02 : s.c - .02;
    to(target * vh, 420 + 620 * Math.abs(target - p));
  };
  let held = false; addEventListener('pointerdown', () => { held = true; halt(); }); ['pointerup', 'pointercancel', 'blur'].forEach(e => addEventListener(e, () => { held = false; }));
  const rest = () => { clearTimeout(idle); idle = setTimeout(function wait() { held ? idle = setTimeout(wait, 150) : settle(); }, 130); };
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
  const by = n => S.find(s => s.name === n), probe = document.createElement('div'); probe.className = 'probe'; main.append(probe);
  const stops = touch ? S.map(() => { const e = document.createElement('i'); e.className = 'stop'; main.append(e); return e; }) : [];
  const setup = () => {
    vw = innerWidth; vh = innerHeight;
    if (touch) vh = probe.offsetHeight || vh;   // the height with the address bar shown: nothing jumps when it goes away
    const before = api.on; root.classList.add('scenes'); S.forEach(s => { s.body.style.transform = ''; s.was = undefined; s.k = 1; });
    let fits = touch ? vh >= 500 && vw >= 320 : vw >= 900 && vh >= 560;
    if (fits) for (const s of S) if (s.name !== 'showreel' && s.name !== 'hero') {
      const kids = [...s.el.children], tall = kids.length ? kids[kids.length - 1].getBoundingClientRect().bottom - kids[0].getBoundingClientRect().top : 0;
      s.k = Math.min(1, (vh - (touch ? 36 : 56)) / tall); if (s.k < .74) fits = false; s.el.style.setProperty('--fit', s.k.toFixed(4));
    }
    api.on = fits; root.classList.toggle('scenes', fits); root.classList.toggle('flow', !fits);
    main.style.height = !fits ? '' : touch ? `calc(${(end * vh).toFixed(1)}px + 100lvh)` : (end + 1) * vh + 'px';
    stops.forEach((e, i) => { e.style.top = fits ? (S[i].b * vh).toFixed(1) + 'px' : ''; });
    S.forEach(s => { const st = s.body.style; st.transform = st.opacity = st.transformOrigin = ''; s.el.classList.remove('off'); s.off = undefined; });
    if (fits && touch) {   // fly through the middle of the display, wherever it is on this screen
      const body = by('showreel').body, lap = body.querySelector('.lap'), q = lap.style, n = k => parseFloat(q.getPropertyValue(k)) / 100;
      body.style.transformOrigin = `50% ${(lap.offsetTop + lap.clientHeight * (n('--sy') + n('--sh') / 2)).toFixed(1)}px`;
    }
    if (!fits) S.forEach(s => { const r = s.el.getBoundingClientRect(); s.top = r.top + scrollY; s.h = r.height; });
    y = scrollY / vh; last = 0; fits ? show() : flow();
    if (before !== fits) setTimeout(() => dispatchEvent(new Event('scroll')), 0);
  };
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
