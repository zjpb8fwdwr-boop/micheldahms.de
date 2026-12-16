// One camera move through the whole page. With a mouse or trackpad on a large enough window every [data-scene] is a full
// screen on one axis into the depth: what is done flies past the camera, what comes next arrives from far away, and the
// showreel's display is flown through. If scrolling stops between two scenes it glides on to the next one; the wheel itself
// is never taken over. On phones and small windows the page scrolls as usual and the sections only come and go in depth.
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, root = document.documentElement, main = document.querySelector('main.home');
  const S = [...document.querySelectorAll('[data-scene]')].map(el => ({el, name: el.dataset.scene, body: el.querySelector(':scope > .srstick') || el}));
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), part = (x, a, b) => clamp((x - a) / (b - a)), soft = x => x * x * (3 - 2 * x);
  const api = window.scenes = {on: false, off: () => false, reel: () => 0, came: () => 1, rest: () => null};
  if (still || !S.length) return;

  // lengths in screens: how long a scene stays, and the flight to the next one
  const STAY = {hero: .2, showreel: 2.35, skills: .45, app: .45, contact: .05}, FLY = {showreel: 1.05}, REEL = 2;
  let end = 0;
  S.forEach((s, i) => { s.a = i ? S[i - 1].d : -1; s.b = i ? S[i - 1].e : 0; s.c = 0; });
  S.forEach((s, i) => { const p = S[i - 1]; s.a = p ? p.c : -1; s.b = p ? p.d : 0; s.c = s.b + STAY[s.name]; s.d = s.c + (FLY[s.name] || .9); end = s.c; });   // arrives a..b, leaves c..d

  // ---- dust in the air: far, near, streaming past while the camera moves
  const dust = document.createElement('canvas'), g = dust.getContext('2d'); dust.className = 'dust'; dust.setAttribute('aria-hidden', 'true');
  document.querySelector('.field').after(dust);
  const dark = matchMedia('(prefers-color-scheme: dark)'), small = innerWidth < 760;
  const P = Array.from({length: small ? 46 : 110}, (_, k) => ({x: (k * .618034 % 1 - .5) * 2.6, y: (k * .754878 % 1 - .5) * 2.2, z: k * .569840 % 1, c: k % 9 === 0}));
  let vw = 0, vh = 0;
  const air = y => {
    g.clearRect(0, 0, vw, vh);
    for (const p of P) {
      const z = ((p.z - y * .42) % 1 + 1) % 1, k = .28 / (z + .06), x = vw / 2 + p.x * k * vw * .5, q = vh / 2 + p.y * k * vh * .5;
      if (x < -20 || x > vw + 20 || q < -20 || q > vh + 20) continue;
      const r = .6 + k * .8;
      g.globalAlpha = part(z, 1, .75) * part(z, 0, .1) * (dark.matches ? .8 : .42) / Math.max(1, r * .5);
      g.fillStyle = p.c ? (dark.matches ? '#8fb4ff' : '#BE02F5') : dark.matches ? '#fff' : '#1c1c1e';
      g.beginPath(); g.arc(x, q, r, 0, 6.283); g.fill();
    }
  };

  // ---- the flight
  const put = (s, i, o) => {   // i: arrived 0..1, o: gone 0..1
    const off = i <= 0 || o >= 1;
    if (s.off !== off) { s.off = off; s.el.classList.toggle('off', off); s.el.inert = false; dispatchEvent(new Event('scene')); }
    if (off && s.was) return; s.was = off;
    const st = s.body.style, near = s.name === 'showreel';
    s.el.style.setProperty('--in', i.toFixed(4)); s.el.style.setProperty('--out', o.toFixed(4));
    if (s.name === 'hero') { st.opacity = 1 - part(o, .45, .95); return; }
    const z = i < 1 ? 1 / (1 + Math.pow(1 - i, 1.6) * 1.9) : near ? 1 / (1 - soft(o) * .74) : 1 / (1 - Math.pow(o, 1.5) * .5);
    const scale = z * s.k, blur = near ? 0 : i < 1 ? (1 - soft(i)) * 9 : soft(o) * 14;
    st.transform = Math.abs(scale - 1) < .0005 ? '' : `scale(${scale.toFixed(4)})`;
    st.opacity = i < 1 ? soft(part(i, .22, .85)) : o > 0 ? 1 - soft(near ? part(o, .42, .95) : part(o, .1, .72)) : '';
    st.filter = blur > .3 ? `blur(${blur.toFixed(1)}px)` : '';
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
    air(y); api.on ? show() : flow();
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
    if (!api.on || glide) return;
    const p = scrollY / vh, s = S.find(s => p > s.c + .004 && p < s.d - .004 && s !== S[S.length - 1]); if (!s) return;
    const x = part(p, s.c, s.d), on = dir > 0 ? x > .1 : x > .9, target = on ? s.d + .02 : s.c - .02;
    to(target * vh, 420 + 620 * Math.abs(target - p));
  };
  let held = false; addEventListener('pointerdown', () => { held = true; halt(); }); ['pointerup', 'pointercancel', 'blur'].forEach(e => addEventListener(e, () => { held = false; }));
  ['wheel', 'touchstart', 'keydown'].forEach(e => addEventListener(e, halt, {passive: true}));
  addEventListener('scroll', () => {
    if (scrollY !== prev) dir = scrollY > prev ? 1 : -1; prev = scrollY; wake();
    if (!glide) { clearTimeout(idle); idle = setTimeout(function wait() { held ? idle = setTimeout(wait, 150) : settle(); }, 130); }
  }, {passive: true});
  addEventListener('focusin', e => {   // the keyboard reaches a scene that is not here yet: go there
    const s = api.on && e.target.matches(':focus-visible') && S.find(s => s.el.contains(e.target));
    if (s && (scrollY / vh < s.b || scrollY / vh > s.c)) to((s.b + .02) * vh, 700);
  });

  // ---- which of the two
  const setup = () => {
    vw = innerWidth; vh = innerHeight; const dp = Math.min(2, devicePixelRatio || 1);
    dust.width = vw * dp; dust.height = vh * dp; g.setTransform(dp, 0, 0, dp, 0, 0);
    const before = api.on; root.classList.add('scenes'); S.forEach(s => { s.body.style.transform = ''; s.was = undefined; s.k = 1; });
    let fits = vw >= 900 && vh >= 560 && !matchMedia('(pointer: coarse)').matches;
    if (fits) for (const s of S) if (s.name !== 'showreel' && s.name !== 'hero') {
      const kids = [...s.el.children], tall = kids.length ? kids[kids.length - 1].getBoundingClientRect().bottom - kids[0].getBoundingClientRect().top : 0;
      s.k = Math.min(1, (vh - 56) / tall); if (s.k < .74) fits = false; s.el.style.setProperty('--fit', s.k.toFixed(4));
    }
    api.on = fits; root.classList.toggle('scenes', fits); root.classList.toggle('flow', !fits);
    main.style.height = fits ? (end + 1) * vh + 'px' : '';
    S.forEach(s => { const st = s.body.style; st.transform = st.opacity = st.filter = st.transformOrigin = ''; s.el.classList.remove('off'); s.off = undefined; });
    if (!fits) S.forEach(s => { const r = s.el.getBoundingClientRect(); s.top = r.top + scrollY; s.h = r.height; });
    y = scrollY / vh; last = 0; air(y); fits ? show() : flow();
    if (before !== fits) setTimeout(() => dispatchEvent(new Event('scroll')), 0);
  };
  const by = n => S.find(s => s.name === n);
  api.off = n => api.on && !!by(n).off;
  api.came = n => api.on ? part(scrollY / vh, by(n).a, by(n).b + .15) : 1;
  api.reel = () => part(scrollY / vh, by('showreel').b - .3, by('showreel').b - .3 + REEL);
  api.rest = n => [(by(n).b + .01) * vh, (by(n).c - .01) * vh];
  setup();
  let again = 0; const later = () => { clearTimeout(again); again = setTimeout(setup, 120); };
  let wide = innerWidth; addEventListener('resize', () => { if (api.on || innerWidth !== wide) { wide = innerWidth; later(); } });   // not for a phone's address bar
  document.fonts.ready.then(later); addEventListener('load', later);
  if ('ResizeObserver' in window) { let h = 0; new ResizeObserver(() => { if (!api.on && main.offsetHeight !== h) { h = main.offsetHeight; later(); } }).observe(main); }
})();
