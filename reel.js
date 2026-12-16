// Showreel: a rendered laptop opens while the section is pinned and the camera moves in on its display (phones and touch
// screens: it opens once when it comes into view). From the opened frame on, the real video lies exactly on the display,
// its reflection on the keyboard, and its controls inside the display.
(() => {
  const lap = document.querySelector('.lap'); if (!lap) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  const $ = q => lap.querySelector(q), pin = lap.closest('.showreel'), ver = lap.dataset.v;
  const v = $('video'), cv = $('.shot'), g = cv.getContext('2d'), sp = $('.spill canvas'), sg = sp.getContext('2d');
  const say = (key, de) => (window.t && window.t(key)) || de;

  const get = (url, tries = 3) => fetch(url).then(r => { if (!r.ok) throw r.status; return r; })   // a dropped connection: once more
    .catch(e => { if (tries < 2) throw e; return new Promise(r => setTimeout(r, 600)).then(() => get(url, tries - 1)); });

  get(`reel/laptop/move.json?v=${ver}`).then(r => r.json()).then(move => {
    // frames 0..O: the lid opens; O..N-1 (desktop only): the camera moves in, the keyboard leaves at the bottom.
    // move.rects: the display's rectangle (x, y, w, h in % of the frame) for O..N-1; move.deck: how the keyboard plane
    // moves from frame O (a homography in 0..1), which the reflection follows.
    const O = move.open, N = touch ? O + 1 : move.frames, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
    let cur = still ? N - 1 : 0, goal = cur, shown = -1, vis = false, rolling = false, raf = 0, last = 0;
    const open = () => shown >= O;

    // ---- frames: all files are fetched early, but only the ones around the playhead are kept unpacked (off the main
    // thread), plus a few spread over the whole move, so there is always a near one to show and nothing ever waits
    const files = [], maps = new Map(), busy = new Set(), KEEP = 8;
    const anchor = n => n === 0 || n === O || n === N - 1 || n % 12 === 0;
    const unpack = n => {
      if (!files[n] || maps.has(n) || busy.has(n)) return;
      busy.add(n);
      const opt = touch ? {resizeWidth: 1100, resizeHeight: 715, resizeQuality: 'high'} : undefined;
      (opt ? createImageBitmap(files[n], opt).catch(() => createImageBitmap(files[n])) : createImageBitmap(files[n]))
        .then(b => { maps.set(n, b); wake(); }).catch(() => {}).finally(() => busy.delete(n));
    };
    const around = () => {
      const c = Math.round(cur), ahead = goal >= cur ? 1 : -1;
      for (let d = 0; d <= KEEP; d++) { unpack(c + d * ahead); if (d < 4) unpack(c - d * ahead); }
      for (const [n, b] of maps) if (!anchor(n) && Math.abs(n - c) > KEEP + 4) { b.close(); maps.delete(n); }
    };
    let loading = false;
    const load = () => {
      if (loading) return; loading = true;
      const all = [...Array(N).keys()], order = touch ? all
        : [...new Set([Math.round(cur), 0, O, N - 1, ...all.filter(anchor), ...all.filter(n => n % 4 === 0), ...all.filter(n => n % 2 === 0), ...all])];
      const next = () => {
        const n = order.shift(); if (n === undefined) return;
        get(`reel/laptop/f${String(n).padStart(2, '0')}.webp?v=${ver}`).then(r => r.blob())
          .then(b => { files[n] = b; if (anchor(n) || Math.abs(n - cur) <= KEEP) unpack(n); wake(); }).catch(() => {}).finally(next);
      };
      for (let k = 0; k < 6; k++) next();
    };

    // ---- drawing
    const place = () => {
      const i = Math.max(0, shown - O), [a, b, c, d, e, f, p, q] = move.deck[i], w = lap.clientWidth, h = lap.clientHeight;
      ['--sx', '--sy', '--sw', '--sh'].forEach((k, n) => lap.style.setProperty(k, move.rects[i][n] + '%'));
      sp.style.transform = `matrix3d(${[a, d * h / w, 0, p / w, b * w / h, e, 0, q / h, 0, 0, 1, 0, c * w, f * h, 0, 1].map(n => +n.toFixed(7))})`;
    };
    addEventListener('resize', () => { if (shown >= 0) place(); scrub(); });
    const draw = () => {
      const c = Math.round(cur); let best = -1;
      for (const n of maps.keys()) if (best < 0 || Math.abs(n - c) < Math.abs(best - c)) best = n;
      if (best < 0 || best === shown) return;
      const b = maps.get(best);
      if (cv.width !== b.width) { cv.width = b.width; cv.height = b.height; }
      g.clearRect(0, 0, cv.width, cv.height); g.drawImage(b, 0, 0); shown = best;
      lap.classList.add('drawn'); place(); state();
    };
    const tick = now => {
      raf = 0; const dt = Math.min(50, now - last); last = now;
      if (rolling) {   // touch: 30 frames a second, waiting for a frame that is not there yet instead of skipping it
        if (maps.has(Math.min(O, Math.floor(cur) + 1))) cur = Math.min(O, cur + dt * .03);
        goal = O; if (cur >= O) rolling = false;
      } else cur += (goal - cur) * (1 - Math.exp(-dt / 70));   // the wheel comes in steps, the camera glides
      if (Math.abs(goal - cur) < .02) cur = goal;
      around(); draw();
      if (cur !== goal || rolling) wake();
    };
    const wake = () => { if (!raf) { if (performance.now() - last > 100) last = performance.now() - 16; raf = requestAnimationFrame(tick); } };
    const scrub = () => {
      if (still || touch) return wake();
      const r = pin.getBoundingClientRect(), vh = innerHeight, lead = vh * .2;
      goal = clamp((lead - r.top) / (pin.offsetHeight - vh + lead) / .94, 0, 1) * (N - 1); wake();
    };

    // ---- the video on the display
    let stopped = false, started = false;
    const state = () => {
      lap.classList.toggle('open', open());
      if (cur > O * .4 && v.preload !== 'auto') v.preload = 'auto';
      if (open() && vis && v.paused && !stopped) {
        if (!started) { started = true; v.currentTime = 20; }   // starts on the very picture that is rendered on the display
        v.play().catch(() => {});
      }
      if ((!open() || !vis) && !v.paused) v.pause();
    };
    v.addEventListener('playing', () => { lap.classList.add('live'); mirror(); });

    // the same video once more, upside down and tiny (so it comes out soft), through the rendered light mask
    let mirroring = false;
    const reflect = async () => {
      try {
        const b = await createImageBitmap(v, {resizeWidth: 64, resizeHeight: 29}), w = sp.width, h = sp.height, y0 = .56 * h, y1 = .97 * h;
        sg.setTransform(1, 0, 0, -1, 0, y0 + y1); sg.drawImage(b, .16 * w, y0, .68 * w, y1 - y0); b.close();
      } catch {}
    };
    const mirror = async () => {
      if (mirroring) return; mirroring = true;
      while (!v.paused) { await reflect(); await new Promise(r => setTimeout(r, 60)); }
      mirroring = false;
    };
    v.addEventListener('seeked', () => { if (v.paused && started) reflect(); });

    // ---- controls in the display
    const play = $('.play'), snd = $('.snd'), seek = $('.seek');
    let heard = false, held = false;
    const label = () => {
      lap.classList.toggle('paused', v.paused); lap.classList.toggle('muted', v.muted); lap.classList.toggle('heard', heard);
      play.setAttribute('aria-label', v.paused ? say('srPlay', 'Abspielen') : say('srPause', 'Pause'));
      snd.setAttribute('aria-label', !heard ? say('srSound', 'Mit Ton ansehen') : v.muted ? say('srUnmute', 'Ton an') : say('srMute', 'Ton aus'));
    };
    ['play', 'pause', 'volumechange'].forEach(e => v.addEventListener(e, label)); label();
    const toggle = () => { stopped = !v.paused; stopped ? v.pause() : (started = true, v.play().catch(() => {})); };
    play.addEventListener('click', toggle);
    $('.ctl').addEventListener('click', e => { if (e.target === e.currentTarget) toggle(); });   // the picture itself
    snd.addEventListener('click', () => {
      v.muted = !v.muted;
      if (!v.muted) {
        stopped = false;
        if (!heard) {   // the first time: from the start, all the way in
          heard = started = true; v.currentTime = 0;
          if (!touch && !still) scrollTo({top: pin.getBoundingClientRect().top + scrollY + pin.offsetHeight - innerHeight, behavior: 'smooth'});
        }
        v.play().catch(() => {});
      }
      label();
    });
    const bar = () => { if (!held && v.duration) { seek.value = v.currentTime / v.duration * 1000; seek.style.setProperty('--p', seek.value / 10 + '%'); } };
    v.addEventListener('timeupdate', bar);
    seek.addEventListener('input', () => { held = true; seek.style.setProperty('--p', seek.value / 10 + '%'); if (v.duration) { started = true; v.currentTime = seek.value / 1000 * v.duration; } });
    seek.addEventListener('change', () => { held = false; });

    // ---- when
    new IntersectionObserver(e => { if (e[0].isIntersecting) load(); }, {rootMargin: '1500px 0px'}).observe(lap);
    const early = () => { if (!navigator.connection?.saveData) (window.requestIdleCallback || setTimeout)(load); };
    document.readyState === 'complete' ? early() : addEventListener('load', early);
    let rolled = still;
    new IntersectionObserver(e => {
      vis = e[0].isIntersecting;
      if (touch && vis && !rolled) { rolled = rolling = true; }
      state(); scrub();
    }, {threshold: touch ? .5 : .2}).observe(lap);
    if (!touch) addEventListener('scroll', scrub, {passive: true});
    scrub();
  }).catch(() => {});
})();
