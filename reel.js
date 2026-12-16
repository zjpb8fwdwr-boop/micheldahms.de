// Showreel: a rendered laptop opens while the section is pinned and the camera moves in on its display (phones and touch
// screens: it opens once when it comes into view). From the opened frame on, the real video lies exactly on the display,
// its reflection on the keyboard, and its controls inside the display.
(() => {
  const lap = document.querySelector('.lap'); if (!lap) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  const $ = q => lap.querySelector(q), pin = lap.closest('.showreel'), ver = lap.dataset.v;
  const v = $('video'), cv = $('.shot'), g = cv.getContext('2d'), sp = $('.sheen');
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
      if (loading) return; loading = true; glow().catch(() => {});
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

    // ---- its reflection: rendered once per field of the display (8 x 4) is what keys and aluminium really mirror of it,
    // sharp where the material is smooth and blurred where it is rough. Here every field gets the colour the video has there.
    const FRAG = `#version 300 es
precision highp float; uniform float LOD; uniform sampler2D sheen, fields, film; in vec2 at; out vec4 o;
void main() {
  vec3 light = vec3(0.); vec2 cell = clamp(at, vec2(.0022, .0056), vec2(.9978, .9944));
  for (int j = 0; j < 4; j++) for (int i = 0; i < 8; i++) {
    float share = texture(fields, (cell + vec2(i, j)) / vec2(8., 4.)).r;
    light += share * share * pow(textureLod(film, (vec2(i, j) + .5) / vec2(8., 4.), LOD).rgb, vec3(2.2));
  }
  float s = texture(sheen, at).r; light *= pow(s, 2.7) * GAIN;
  light = 1. - exp(-light); light = mix(light * 12.92, 1.055 * pow(light, vec3(1. / 2.4)) - .055, step(.0031308, light));
  o = vec4(light, max(light.r, max(light.g, light.b)));   // light is added, nothing is covered
}`;
    let gl = null, paint = null;
    const glow = async () => {
      gl = sp.getContext('webgl2', {premultipliedAlpha: true, antialias: false}); if (!gl) return;
      const pic = n => get(`reel/laptop/${n}.webp?v=${ver}`).then(r => r.blob()).then(b => createImageBitmap(b, {colorSpaceConversion: 'none'}).catch(() => createImageBitmap(b)));
      const [sheen, fields] = await Promise.all([pic('sheen'), pic('sheen-fields')]);
      const p = gl.createProgram(), sh = (t, src) => { const x = gl.createShader(t); gl.shaderSource(x, src); gl.compileShader(x); gl.attachShader(p, x); };
      sh(gl.VERTEX_SHADER, `#version 300 es
out vec2 at; void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; at = vec2(q.x, 1. - q.y); gl_Position = vec4(q * 2. - 1., 0., 1.); }`);
      sh(gl.FRAGMENT_SHADER, FRAG.replace('GAIN', '2.7')); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { gl = null; return; }
      gl.useProgram(p); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      const tex = (n, name, im) => {
        gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.uniform1i(gl.getUniformLocation(p, name), n);
        [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, im ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
        if (im) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      };
      tex(0, 'sheen', sheen); tex(1, 'fields', fields); tex(2, 'film');
      const lod = gl.getUniformLocation(p, 'LOD'); gl.activeTexture(gl.TEXTURE2);
      paint = () => {   // all at once, in the very callback of the new video frame, so the reflection never trails behind
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v); gl.generateMipmap(gl.TEXTURE_2D);
        gl.uniform1f(lod, Math.log2(v.videoWidth / 10)); gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      if (started) reflect();
    };
    sp.addEventListener('webglcontextlost', e => { e.preventDefault(); paint = null; });
    const reflect = () => { try { if (paint && v.readyState > 1) paint(); } catch { paint = null; } };
    let mirroring = false;
    const each = f => v.requestVideoFrameCallback ? v.requestVideoFrameCallback(f) : requestAnimationFrame(f);
    const mirror = () => { if (mirroring) return; mirroring = true; const step = () => { if (v.paused) { mirroring = false; return; } reflect(); each(step); }; step(); };
    v.addEventListener('seeked', () => { if (v.paused && started) reflect(); });

    // ---- controls in the display
    const play = $('.play'), snd = $('.snd'), seek = $('.seek'), ctl = $('.ctl');
    let heard = false, held = false;
    const label = () => {
      lap.classList.toggle('paused', v.paused); lap.classList.toggle('muted', v.muted); lap.classList.toggle('heard', heard);
      play.setAttribute('aria-label', v.paused ? say('srPlay', 'Abspielen') : say('srPause', 'Pause'));
      snd.setAttribute('aria-label', !heard ? say('srSound', 'Mit Ton ansehen') : v.muted ? say('srUnmute', 'Ton an') : say('srMute', 'Ton aus'));
    };
    ['play', 'pause', 'volumechange'].forEach(e => v.addEventListener(e, label)); label();
    const toggle = () => { stopped = !v.paused; stopped ? v.pause() : (started = true, v.play().catch(() => {})); };
    play.addEventListener('click', toggle);
    // they come when asked for (pointer over the display, a tap, the keyboard) and leave again; while paused they stay
    let gone = 0; const shownNow = () => lap.classList.contains('asked');
    const hide = () => { clearTimeout(gone); lap.classList.remove('asked'); };
    const ask = (ms = 2200) => { lap.classList.add('asked'); clearTimeout(gone); gone = setTimeout(() => held ? ask() : hide(), ms); };
    ctl.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') ask(); });
    ctl.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !held) hide(); });
    ctl.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) ask(6000); });
    let by = 'mouse'; ctl.addEventListener('pointerdown', e => { by = e.pointerType; });
    ctl.addEventListener('click', e => {
      if (e.target !== ctl) return ask();
      if (by === 'mouse') { toggle(); ask(); } else shownNow() && !v.paused ? hide() : ask(3000);
    });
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
