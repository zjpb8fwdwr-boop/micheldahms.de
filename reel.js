// Showreel: a rendered laptop opens while the section is pinned and the camera moves in on its display (phones and touch
// screens: it opens once when it comes into view). From the opened frame on, the real video lies exactly on the display,
// its reflection on the keyboard. A click on the laptop takes the camera right up to the display, where the controls appear;
// another click takes it back.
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
    const stick = lap.parentElement;
    let cur = still ? N - 1 : 0, goal = cur, shown = -1, vis = false, rolling = false, rush = false, raf = 0, last = 0;
    const open = () => shown >= O;

    // ---- right up to the display: amt runs 0..1 from wherever the camera is to frame F, the one in which the display is
    // as large as it may get on this screen; what is missing (or a picture not loaded yet) is made up by scaling
    let amt = 0, from = 0, to = 0, since = 0, F = N - 1, nearY = 0;
    const size = () => {
      const w = Math.min(innerWidth * (touch ? .97 : .94), innerHeight * .88 * 1.5233), k = move.rects.findIndex(r => r[2] / 100 * lap.clientWidth >= w);
      F = k < 0 || !touch ? move.frames - 1 : O + k; return w;   // mouse: the camera is there already
    };
    size();
    const pos = () => cur + (F - cur) * amt;
    const fit = () => {
      if (!amt) { lap.style.transform = ''; return; }
      const W = lap.clientWidth, H = lap.clientHeight, p = Math.max(0, Math.min(cur - O, move.rects.length - 1)), i = Math.floor(p);
      const px = r => ({w: r[2] / 100 * W, x: (r[0] + r[2] / 2) / 100 * W, y: (r[1] + r[3] / 2) / 100 * H});
      const mix = (a, b, k) => a + (b - a) * k, A = px(move.rects[i]), B = px(move.rects[Math.min(i + 1, move.rects.length - 1)]), k = p - i;
      const far = {w: mix(A.w, B.w, k), x: mix(A.x, B.x, k), y: mix(A.y, B.y, k)}, box = stick.getBoundingClientRect();
      const near = {w: size(), x: innerWidth / 2 - box.left - lap.offsetLeft, y: touch && !(window.scenes && scenes.on) ? far.y : innerHeight / 2 - box.top - lap.offsetTop};
      const now = px(move.rects[Math.max(0, shown - O)]), s = far.w * Math.pow(near.w / far.w, amt) / now.w;
      lap.style.transform = `translate(${(mix(far.x, near.x, amt) - s * now.x).toFixed(2)}px,${(mix(far.y, near.y, amt) - s * now.y).toFixed(2)}px) scale(${s.toFixed(5)})`;
    };
    const go = near => {
      if (near === !!to) return;
      from = amt; to = near ? 1 : 0; since = performance.now(); pin.classList.toggle('near', near); hide();
      if (near) {
        size(); rest(); lap.classList.add('known');
        const r = pin.getBoundingClientRect(), d = lap.getBoundingClientRect(), q = move.rects[Math.max(0, shown - O)];
        nearY = window.scenes && scenes.on ? clamp(scrollY, ...scenes.rest('showreel')) : scrollY + (touch ? d.top + (q[1] + q[3] / 2) / 100 * lap.clientHeight - innerHeight / 2 : r.top > 0 ? r.top : Math.min(0, r.bottom - innerHeight));
        if (Math.abs(nearY - scrollY) > 2) scrollTo({top: nearY, behavior: still ? 'auto' : 'smooth'});
      }
      if (still) amt = to;
      wake();
    };

    // ---- frames: all files are fetched early, but only the ones around the playhead are kept unpacked (off the main
    // thread), plus a few spread over the whole move, so there is always a near one to show and nothing ever waits
    const files = [], maps = new Map(), busy = new Set(), KEEP = 8;
    const anchor = n => n === 0 || n === O || n === N - 1 || n === F || n % 12 === 0;
    const unpack = n => {
      if (!files[n] || maps.has(n) || busy.has(n)) return;
      busy.add(n);
      createImageBitmap(files[n])
        .then(b => { maps.set(n, b); wake(); }).catch(() => {}).finally(() => busy.delete(n));
    };
    const around = () => {
      const c = Math.round(pos()), ahead = amt !== to ? Math.sign((to - amt) * (F - cur)) || 1 : goal >= cur ? 1 : -1;
      for (let d = 0; d <= KEEP; d++) { unpack(c + d * ahead); if (d < 4) unpack(c - d * ahead); }
      for (const [n, b] of maps) if (!anchor(n) && Math.abs(n - c) > KEEP + 4) { b.close(); maps.delete(n); }
    };
    const fill = order => {   // touch screens: smaller pictures while the lid opens (s/), the full ones from the open display on
      const next = () => {
        const n = order.shift(); if (n === undefined) return;
        get(`reel/laptop/${touch && n < O ? 's/' : ''}f${String(n).padStart(2, '0')}.webp?v=${ver}`).then(r => r.blob())
          .then(b => { files[n] = b; if (anchor(n) || Math.abs(n - pos()) <= KEEP) unpack(n); wake(); }).catch(() => {}).finally(next);
      };
      for (let k = 0; k < 6; k++) next();
    };
    let more = !touch;   // touch screens fetch the pictures of the way up to the display once the lid is open
    const rest = () => { if (more) return; more = true; fill([F, ...Array.from({length: F - O}, (_, k) => O + 1 + k).filter(n => n !== F)]); };
    let loading = false;
    const load = () => {
      if (loading) return; loading = true; glow().catch(() => {});
      const all = [...Array(N).keys()], order = touch ? [...new Set([0, 1, 2, 3, O, ...all])]
        : [...new Set([Math.round(cur), 0, O, N - 1, ...all.filter(anchor), ...all.filter(n => n % 4 === 0), ...all.filter(n => n % 2 === 0), ...all])];
      fill(order);
    };

    // ---- drawing
    const place = () => {
      const i = Math.max(0, shown - O), [a, b, c, d, e, f, p, q] = move.deck[i], w = lap.clientWidth, h = lap.clientHeight;
      ['--sx', '--sy', '--sw', '--sh'].forEach((k, n) => lap.style.setProperty(k, move.rects[i][n] + '%'));
      sp.style.transform = `matrix3d(${[a, d * h / w, 0, p / w, b * w / h, e, 0, q / h, 0, 0, 1, 0, c * w, f * h, 0, 1].map(n => +n.toFixed(7))})`;
    };
    addEventListener('resize', () => { size(); if (shown >= 0) place(); scrub(); });
    const draw = () => {
      const c = Math.round(pos()); let best = -1;
      for (const n of maps.keys()) if (best < 0 || Math.abs(n - c) < Math.abs(best - c)) best = n;
      if (best < 0 || best === shown) return;
      const b = maps.get(best);
      if (cv.width !== b.width) { cv.width = b.width; cv.height = b.height; }
      g.clearRect(0, 0, cv.width, cv.height); g.drawImage(b, 0, 0); shown = best;
      lap.classList.add('drawn'); place(); state(); haze();
    };
    // ---- the same picture out of focus, for the flight into the display (scenes.js fades it in): small, blurred once
    const sc = $('.soft1'), sg = sc.getContext('2d', {willReadFrequently: true}), s2 = $('.soft2').getContext('2d'); let later = 0;
    const blur = () => {
      if (!open() || !maps.has(shown)) return;
      const w = sc.width, h = sc.height, r = move.rects[shown - O];
      sg.clearRect(0, 0, w, h); sg.imageSmoothingQuality = 'high'; sg.drawImage(maps.get(shown), 0, 0, w, h);
      sg.fillStyle = '#010102'; sg.fillRect(r[0] / 100 * w, r[1] / 100 * h, r[2] / 100 * w, r[3] / 100 * h);   // the display is off here
      const im = sg.getImageData(0, 0, w, h), d = im.data; let a = new Float32Array(d.length), b = new Float32Array(d.length);
      for (let i = 0; i < d.length; i += 4) { const k = d[i + 3] / 255; a[i] = d[i] * k; a[i + 1] = d[i + 1] * k; a[i + 2] = d[i + 2] * k; a[i + 3] = d[i + 3]; }
      const pass = (len, lines, step, line, R) => {
        const n = 2 * R + 1;
        for (let l = 0; l < lines; l++) for (let c = 0; c < 4; c++) {
          const o = l * line + c, at = i => a[o + Math.min(len - 1, Math.max(0, i)) * step]; let sum = 0;
          for (let i = -R; i <= R; i++) sum += at(i);
          for (let i = 0; i < len; i++) { b[o + i * step] = sum / n; sum += at(i + R + 1) - at(i - R); }
        }
        [a, b] = [b, a];
      };
      const out = (to, R, times) => {
        for (let k = 0; k < times; k++) { pass(w, h, 4, w * 4, R); pass(h, w, w * 4, 4, R); }
        for (let i = 0; i < d.length; i += 4) { const k = a[i + 3] / 255 || 1; d[i] = a[i] / k; d[i + 1] = a[i + 1] / k; d[i + 2] = a[i + 2] / k; d[i + 3] = a[i + 3]; }
        to.putImageData(im, 0, 0);
      };
      out(sg, 1, 2); out(s2, 3, 3); lap.classList.add('hazy');   // a little, then a lot
    };
    const haze = () => { lap.classList.remove('hazy'); clearTimeout(later); if (open()) later = setTimeout(blur, 160); };
    // ---- standing still, a picture with twice the pixels fades in over the last frame of the move
    let sharp = null, wanted = false;
    const crisp = () => {
      const at = touch ? O : N - 1, rests = shown === at && Math.round(pos()) === at && (amt === to || !touch) && cur === goal;
      if (rests && !wanted && lap.clientWidth * devicePixelRatio > 1700) {
        wanted = true; const im = new Image(); im.src = `reel/laptop/x${at}.webp?v=${ver}`; im.alt = ''; im.className = 'sharp';
        im.decode().then(() => { cv.after(im); sharp = im; requestAnimationFrame(() => requestAnimationFrame(crisp)); }).catch(() => {});
      }
      lap.classList.toggle('crisp', !!sharp && rests);
    };
    const tick = now => {
      raf = 0; const dt = Math.min(50, now - last); last = now;
      if (rolling) {   // touch: 30 frames a second, waiting for a frame that is not there yet instead of skipping it
        if (rush) cur = Math.min(O, cur + dt * .1);   // somebody is already scrolling on
        else if (maps.has(Math.min(O, Math.floor(cur) + 1))) cur = Math.min(O, cur + dt * .03);
        goal = O; if (cur >= O) { rolling = false; rest(); }
      } else if (window.scenes && scenes.on) {   // the lid opens by itself, then the camera goes in slowly; on the way back both hurry
        if (!(scenes.diving && scenes.diving())) cur += clamp((goal - cur) * (1 - Math.exp(-dt / (goal > cur ? 190 : 70))), -dt * .13, dt * (rush && cur < O ? .12 : .032 + .034 * clamp((O + 1 - cur) / 9, 0, 1)));
      } else cur += clamp((goal - cur) * (1 - Math.exp(-dt / 70)), -dt * .12, dt * .075);   // the wheel comes in steps, the camera glides
      if (Math.abs(goal - cur) < .02) cur = goal;
      if (amt !== to) {
        const x = clamp((now - since) / 1050, 0, 1); amt = x === 1 ? to : from + (to - from) * (x < .5 ? 4 * x * x * x : 1 - Math.pow(2 - 2 * x, 3) / 2);
        if (amt === 1) ask(3400);
      }
      around(); draw(); fit();
      if (window.scenes && scenes.follow) scenes.follow();
      crisp();
      if ((cur !== goal || rolling || amt !== to) && !(cur !== goal && !rolling && amt === to && window.scenes && scenes.diving && scenes.diving())) wake();
    };
    const wake = () => { if (!raf) { if (performance.now() - last > 100) last = performance.now() - 16; raf = requestAnimationFrame(tick); } };
    const scrub = () => {
      if (still || touch) return wake();
      if (window.scenes && scenes.on) { goal = scenes.reel() * (N - 1); return wake(); }   // scenes.js runs the camera through the page
      const r = pin.getBoundingClientRect(), vh = innerHeight, lead = vh * .2;
      goal = clamp((lead - r.top) / (pin.offsetHeight - vh + lead) / .94, 0, 1) * (N - 1); wake();
    };

    // ---- the video on the display
    let stopped = false, started = false;
    const state = () => {
      lap.classList.toggle('open', open());
      if (cur > O * .4 && v.preload !== 'auto') v.preload = 'auto';
      const seen = window.scenes && scenes.on ? !scenes.off('showreel') && !(v.muted && scenes.covered()) : vis;   // with sound it plays on until it has faded out; in the flight it is larger than the screen, so vis says nothing there
      if (open() && seen && v.paused && !stopped) {
        if (!started) { started = true; v.currentTime = 20; }   // starts on the very picture that is rendered on the display
        v.play().catch(() => {});
      }
      if ((!open() || !seen) && !v.paused) v.pause();
    };
    v.addEventListener('playing', () => { lap.classList.add('live'); mirror(); });
    v.addEventListener('playing', () => setTimeout(() => lap.classList.add('known'), 4500), {once: true});   // the hint under the picture has been read

    // ---- its sound: the further the camera is away, the more muffled (two low-passes, 24 dB) and the quieter, both ways.
    // Set up with the first tap on the sound button, because browsers start audio only then; without it the plain volume fades.
    let ac = null, wired = null;
    const away = () => {
      if (window.scenes && scenes.on) return scenes.away();
      const r = lap.getBoundingClientRect(), seen = Math.max(0, Math.min(innerHeight, r.bottom) - Math.max(0, r.top)) / Math.min(innerHeight, r.height || 1), end = touch ? .55 : .25;
      return 1 - clamp((seen - end) / (.95 - end), 0, 1);
    };
    const hear = () => {
      if (v.muted && !wired) return;
      const x = away(), loud = v.muted ? 0 : Math.cos(Math.PI / 2 * clamp((x - .22) / .7, 0, 1)), hz = 20000 * Math.pow(.009, clamp(x / .8, 0, 1));
      if (!wired) { v.volume = loud; return; }
      const t = ac.currentTime; wired.low.forEach(f => f.frequency.setTargetAtTime(Math.min(hz, ac.sampleRate / 2.1), t, .03)); wired.gain.gain.setTargetAtTime(loud, t, .03);
    };
    const wire = () => {
      try { if (navigator.audioSession) navigator.audioSession.type = v.muted ? 'auto' : 'playback'; } catch {}   // iPhone: also with the ring switch on silent, as videos do
      const A = window.AudioContext || window.webkitAudioContext; if (!A || v.muted) return;
      ac = ac || new A();
      Promise.resolve(ac.state === 'running' || ac.resume()).then(() => {
        if (wired || ac.state !== 'running') return;
        const low = [ac.createBiquadFilter(), ac.createBiquadFilter()], gain = ac.createGain();
        low.forEach((f, i) => { f.type = 'lowpass'; f.Q.value = i ? 2.3 : -5.3; f.frequency.value = 20000; });   // in dB: together a Butterworth of 4th order
        ac.createMediaElementSource(v).connect(low[0]).connect(low[1]).connect(gain).connect(ac.destination);
        v.volume = 1; wired = {low, gain}; hear();
      }).catch(() => {});
    };
    const revive = () => { if (wired && ac.state !== 'running' && !document.hidden) ac.resume().catch(() => {}); };   // after a call or from the background
    ['pointerup', 'visibilitychange'].forEach(e => document.addEventListener(e, revive)); v.addEventListener('playing', () => { revive(); hear(); });
    v.addEventListener('volumechange', () => { if (wired) hear(); });
    addEventListener('scroll', () => { if (!(window.scenes && scenes.on)) hear(); }, {passive: true});
    if (window.scenes) scenes.hear = hear;

    // ---- its reflection: rendered once per field of the display (8 x 4) is what keys and aluminium really mirror of it,
    // sharp where the material is smooth and blurred where it is rough. Here every field gets the colour the video has there.
    const FRAG = `#version 300 es
precision highp float; uniform float LOD, BLUR; uniform sampler2D sheen, fields, film; in vec2 at; out vec4 o;
void main() {
  vec3 light = vec3(0.); vec2 cell = clamp(at, vec2(.0022, .0056), vec2(.9978, .9944));
  for (int j = 0; j < 4; j++) for (int i = 0; i < 8; i++) {
    float share = texture(fields, (cell + vec2(i, j)) / vec2(8., 4.)).r;
    light += share * share * pow(textureLod(film, (vec2(i, j) + .5) / vec2(8., 4.), LOD).rgb, vec3(2.2));
  }
  float s = textureLod(sheen, at, BLUR).r; light *= pow(s, 2.7) * GAIN;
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
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, name === 'fields' ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
        if (im) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
        if (name === 'sheen') gl.generateMipmap(gl.TEXTURE_2D);
      };
      tex(0, 'sheen', sheen); tex(1, 'fields', fields); tex(2, 'film');
      const lod = gl.getUniformLocation(p, 'LOD'), haze = gl.getUniformLocation(p, 'BLUR'); gl.activeTexture(gl.TEXTURE2);
      paint = () => {   // all at once, in the very callback of the new video frame, so the reflection never trails behind
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v); gl.generateMipmap(gl.TEXTURE_2D);
        gl.uniform1f(lod, Math.log2(v.videoWidth / 10)); gl.uniform1f(haze, window.scenes ? scenes.blur * 4.5 : 0);   // out of focus together with the keys
        gl.drawArrays(gl.TRIANGLES, 0, 3);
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
    // they come once the camera is there, leave again after a moment and come back with the pointer, a tap or the keyboard
    let gone = 0, by = 'mouse';
    const hide = () => { clearTimeout(gone); lap.classList.remove('asked'); };
    const ask = (ms = 2400) => { if (!to) return; lap.classList.add('asked'); clearTimeout(gone); gone = setTimeout(() => held ? ask() : hide(), ms); };
    stick.addEventListener('pointerdown', e => { by = e.pointerType; });
    stick.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && amt > .9) ask(); });
    stick.addEventListener('click', e => {
      if (e.target.closest('.ctl > *')) return ask();
      if (!to) { if (lap.contains(e.target)) go(true); }
      else if (by !== 'mouse' && amt === 1 && !v.paused && !lap.classList.contains('asked')) ask(3400);   // a first tap brings them back
      else go(false);
    });
    ctl.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) { go(true); ask(6000); } });
    addEventListener('keydown', e => { if (e.key === 'Escape') go(false); });
    addEventListener('scroll', () => { if (to && performance.now() - since > 1100 && Math.abs(scrollY - nearY) > (touch ? 140 : 80)) go(false); else if (amt) wake(); }, {passive: true});
    $('.hint').textContent = touch ? say('srTap', 'Antippen für Ton') : say('srClick', 'Klicken für Ton');
    snd.addEventListener('click', () => {
      v.muted = !v.muted; wire();
      if (!v.muted) {
        stopped = false;
        if (!heard) { heard = started = true; v.currentTime = 0; }   // the first time: from the start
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
    if (window.scenes) { scenes.ready = open; scenes.hurry = () => { if (touch && !open()) { rolled = rush = true; if (!rolling && cur < O) rolling = true; } rush = true; load(); wake(); }; }
    const roll = () => { if (touch && vis && !rolled && (!window.scenes || scenes.came('showreel') > .7)) { rolled = rolling = true; wake(); } };
    if (touch) addEventListener('scroll', roll, {passive: true});
    new IntersectionObserver(e => {
      vis = e[0].isIntersecting; if (!vis) go(false);
      roll(); state(); scrub();
    }, {threshold: touch ? .5 : .2}).observe(lap);
    if (!touch) addEventListener('scroll', scrub, {passive: true});
    addEventListener('scene', () => { state(); wake(); if (window.scenes && scenes.off('showreel')) go(false); });
    scrub();
  }).catch(() => {});
})();
