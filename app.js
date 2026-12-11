/* Infratech homepage prototype: scroll timelines, pinned sequences and hover "videos". */
(() => {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const seg = (p, a, b) => clamp((p - a) / (b - a));
  const eio = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const eout = t => 1 - Math.pow(1 - t, 3);
  const smooth = t => t * t * (3 - 2 * t);
  let vw = innerWidth, vh = innerHeight, U = vw / 1512;

  /* ---------- pinned sections: progress with lerp ---------- */
  const pins = $$('[data-pin]').map(el => ({ el, key: el.dataset.pin, p: 0, t: 0 }));
  function measure() { vw = innerWidth; vh = innerHeight; U = (vw <= 820 ? vw / 760 : vw / 1512); }
  function targetOf(pin) {
    const r = pin.el.getBoundingClientRect();
    const span = r.height - vh;
    return span <= 0 ? 0 : clamp(-r.top / span);
  }
  const handlers = {};

  /* ---------- PRODUCTS: curl-in cards (frames 1 → 2 → 3) ---------- */
  {
    const cards = $$('[data-cards] .pcard');
    // design-px keyframes per card: [x, scale, rotateY]
    // design-px keyframes per card from the "scroll animation" frames: [x, scale (by height), visible width]
    const K = [
      [[1640, .72, 380], [649, .807, 380], [373, .94, 353], [60, 1, 456]],
      [[2080, .80, 380], [1040, .905, 380], [736, .973, 353], [528, 1, 456]],
      [[2520, .88, 380], [1432, .994, 380], [1102, .994, 353], [996, 1, 456]],
    ];
    const stops = [0, .34, .68, 1];
    function at(frames, p) {
      let i = 0; while (i < stops.length - 2 && p > stops[i + 1]) i++;
      const t = eio(seg(p, stops[i], stops[i + 1]));
      return frames[i].map((v, k) => lerp(v, frames[i + 1][k], t));
    }
    handlers.cards = p => {
      const mob = vw <= 820;
      cards.forEach((c, i) => {
        const local = clamp(p * 1.06 - i * .03);
        let [x, s, w] = at(K[i], local);
        if (mob) { x = lerp(1200 + i * 330, 40 + i * 320, eout(local)); s = lerp(.8, 1, local); w = 456; }
        const ry = lerp(-22, 0, eout(local));                      // page-curl tilt
        const cut = Math.max(0, 456 - w / s) * U;                  // narrower cards mid-curl
        c.style.transform = `translate3d(${x * U}px,0,0) rotateY(${ry}deg) scale(${s})`;
        c.style.clipPath = `inset(0 ${cut}px 0 0 round ${lerp(16, 10, local) * U}px)`;
      });
    };
  }

  /* ---------- MOUNTING: unfolding stack ---------- */
  {
    const stack = $('[data-stack]');
    const cards = $$('.scard', stack);
    const N = cards.length;
    let E = 480, C = 72, G = 6;
    function layout() {
      C = Math.max(52, 76 * U); G = Math.max(4, 6 * U);
      const top = stack.getBoundingClientRect().top - ($('.s-mount .pin').getBoundingClientRect().top);
      E = clamp(vh - top - (N - 1) * (C + G) - Math.max(40, 50 * U), 240, 520 * Math.max(U, .75));
      stack.style.setProperty('--E', E + 'px'); stack.style.setProperty('--c', C + 'px');
      stack.style.height = (N - 1) * (C + G) + E + 'px';
      cards.forEach(c => { c.style.height = E + 'px'; c.style.setProperty('--c', C + 'px'); });
    }
    handlers.mountLayout = layout;
    handlers.mount = p => {
      const T = p * (N - 1);
      const i = Math.floor(T), f = T - i;
      const Td = i + smooth(seg(f, .3, .7));
      let y = 0;
      cards.forEach((c, k) => {
        const ex = clamp(1 - Math.abs(Td - k));
        const h = C + (E - C) * ex;
        c.style.transform = `translate3d(0,${y}px,0)`;
        c.style.clipPath = `inset(0 0 ${E - h}px 0 round ${14 * U}px)`;
        c.style.setProperty('--ex', ex.toFixed(3));
        c.style.setProperty('--hid', (E - h).toFixed(1) + 'px');
        c.classList.toggle('is-open', ex > .5);
        y += h + G;
      });
    };
    cards.forEach((c, k) => $('.scard__head', c).addEventListener('click', () => {
      const pin = pins.find(x => x.key === 'mount');
      const r = pin.el.getBoundingClientRect();
      const y = scrollY + r.top + (k / (N - 1)) * (r.height - vh);
      scrollTo({ top: y, behavior: RM ? 'auto' : 'smooth' });
    }));
  }

  /* ---------- HEATER STORY: 45 → 44 → coil → 23 → explode → 25 ---------- */
  {
    const st = $('[data-stage]');
    const L = Object.fromEntries($$('[data-l]', st).map(e => [e.dataset.l, e]));
    // ring style layers
    $$('.ring', st).forEach(r => r.innerHTML = '<i class="v45"></i><i class="v44"></i><i class="v23"></i>');
    const rings = $$('.ring', st);
    const watts = $$('.watt', st);
    const hOn = $('.h-on', st), hCoil = $('.h-coil', st);
    const parts = {
      top: [$('.p-top', st), 747, 159], p1: [$('.p-1', st), 747, 280], p2: [$('.p-2', st), 747, 416],
      p3: [$('.p-3', st), 747, 566], p5: [$('.p-5', st), 788, 678],
    };
    const assembled = { top: [0, 262], p1: [0, 130], p2: [0, 14], p3: [0, -128], p5: [-40, -238] };
    const labels = $$('.plabel', st);
    const swBtns = $$('.swatches button', st);
    const iso = L.iso;
    let manual = null, lastAuto = -1;
    const setFascia = i => {
      iso.style.setProperty('--fascia', getComputedStyle(swBtns[i]).getPropertyValue('--c'));
      swBtns.forEach((b, k) => b.setAttribute('aria-checked', k === i ? 'true' : 'false'));
    };
    swBtns.forEach((b, i) => b.addEventListener('click', () => { manual = i; setFascia(i); }));

    function fit() {
      const mob = vw <= 820;
      const s = mob ? Math.min(vw / 1000, vh / 868) : Math.min(vw / 1512, vh / 868);
      st.style.setProperty('--s', s);
      st.style.transform = mob
        ? `translate(-50%,-50%) scale(${s}) translateX(${-60}px)`
        : `translate(-50%,-50%) scale(${s})`;
    }
    handlers.heaterFit = fit;

    const op = (el, v) => { el.style.opacity = v.toFixed(3); el.style.visibility = v < .002 ? 'hidden' : 'visible'; };

    handlers.heater = p => {
      // phase weights
      const move = eio(seg(p, .07, .22));          // 45 → 44 travel + gradient
      const coil = eio(seg(p, .22, .32));          // element ignites
      const wipe = eio(seg(p, .34, .46));          // photo → technical drawing
      const isoIn = eio(seg(p, .48, .56));         // drawing → isometric parts
      const explode = eio(seg(p, .56, .68));       // parts separate
      const open = eio(seg(p, .68, .76));          // "se abre": extra spread + labels
      const close = eio(seg(p, .78, .87));         // parts close back
      const iso25 = eio(seg(p, .83, .89));         // closed iso heater (25)
      const colors = seg(p, .89, 1);               // fascia colour cycle

      // heater photo position (45 → 44)
      const hx = lerp(421.5, 0, move), hy = lerp(8, 0, move), hs = lerp(1.07, 1, move);
      L.heater.style.transform = `translate3d(${hx}px,${hy}px,0) scale(${hs})`;
      L.heater.style.clipPath = `inset(0 0 0 ${wipe * 100}%)`;
      op(L.heater, 1 - isoIn);
      op(hOn, coil); op(hCoil, coil * (0.75 + .25 * Math.sin(performance.now() / 260)) * (1 - wipe));

      // rings follow heater, morph style 45 → 44 → 23
      const rx = 756 + hx, ry = 432 + hy;
      const rsx = lerp(1.08, 1, move), rsy = lerp(1.35, 1, move);
      const ringFade = 1 - isoIn;
      L.rings.style.transform = `translate3d(${hx}px,${hy}px,0) scale(${rsx},${rsy})`;
      op(L.rings, ringFade);
      rings.forEach(r => {
        const [a, b, c] = r.children;
        a.style.opacity = (1 - move).toFixed(3);
        b.style.opacity = (move * (1 - wipe)).toFixed(3);
        c.style.opacity = wipe.toFixed(3);
      });
      watts.forEach(w => {
        w.style.opacity = (move * ringFade).toFixed(3);
        w.style.color = wipe > .5 ? '#161513' : '#fff';
        w.style.setProperty('--watt-bg', wipe > .5 ? '#F6F5F3' : 'transparent');
        w.style.transform = `translate(-50%,-50%) scale(${1 / rsx},${1 / rsy})`;
      });

      // background gradient (44)
      op(L.glow, Math.min(move, 1) * (0.82 + .18 * coil) * (1 - wipe));
      L.glow.style.transform = `translate3d(${hx}px,0,0) scale(${lerp(.7, 1, move) * (1 + coil * .06)})`;

      // technical drawing with scan line
      op(L.tech, wipe * (1 - isoIn));
      L.tech.style.clipPath = `inset(0 ${100 - wipe * 100}% 0 0)`;
      L.tech.style.transform = `rotate(${-17 * isoIn}deg) skewX(${-12 * isoIn}deg) scale(${lerp(1, .78, isoIn)})`;
      op(L.scan, wipe > 0 && wipe < 1 ? 1 : 0);
      L.scan.style.transform = `translate3d(${322 + 869 * wipe}px,0,0)`;

      // exploded parts
      const spread = explode * (1 - close) + open * .18 * (1 - close);
      op(L.parts, isoIn * (1 - iso25));
      L.parts.style.transform = `translate3d(0,${28 * spread}px,0) scale(${lerp(1, .9, spread)})`;
      Object.entries(parts).forEach(([k, [el]], idx) => {
        const [ax, ay] = assembled[k];
        const s = 1 - spread;                               // 1 = assembled, 0 = exploded
        const extra = open * (1 - close) * (idx - 2) * 10;  // opens a little further
        el.style.transform = `translate3d(${ax * s}px,${ay * s + extra}px,0)`;
      });
      labels.forEach((l, i) => op(l, clamp(explode * 1.4 - i * .08) * (1 - close)));

      // closed iso heater + swatches
      op(iso, iso25);
      iso.style.transform = `translate3d(0,${(1 - iso25) * 20}px,0) scale(${lerp(.96, 1, iso25)})`;
      op(L.swatches, iso25);
      L.swatches.style.pointerEvents = iso25 > .5 ? 'auto' : 'none';
      const autoIdx = Math.min(6, Math.floor(colors * 7.999));
      if (colors > 0 && autoIdx !== lastAuto) { lastAuto = autoIdx; manual = null; setFascia([1, 0, 2, 3, 4, 5, 6][autoIdx]); }
      if (colors === 0 && lastAuto !== -1 && manual === null) { lastAuto = -1; setFascia(1); }

      // titles
      op(L.t45, 1 - seg(p, .07, .13));
      op(L.t44, seg(p, .13, .19) * (1 - seg(p, .34, .38)));
      op(L.t23, seg(p, .38, .42) * (1 - seg(p, .48, .52)));
      op(L.t24, seg(p, .52, .56) * (1 - seg(p, .80, .84)));
      op(L.t25, seg(p, .84, .88));
    };
  }

  /* ---------- hover "videos" on product cards ---------- */
  {
    const cards = $$('[data-cards] .pcard');
    function placeFx(card) {
      const img = $('.pcard__media img', card);
      if (!img.naturalWidth) return;
      const cw = card.offsetWidth, ch = card.offsetHeight;
      const [px, py] = (img.dataset.pos || '0.5 0.5').split(' ').map(Number);
      img.style.objectPosition = `${px * 100}% ${py * 100}%`;
      const s = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
      const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
      const ox = (cw - dw) * px, oy = (ch - dh) * py;
      $$('.fx[data-box]', card).forEach(fx => {
        const [cx, cy, w, h, rot] = fx.dataset.box.split(' ').map(Number);
        const W = w * dw, H = h * dh, X = ox + cx * dw - W / 2, Y = oy + cy * dh - H / 2;
        Object.assign(fx.style, { left: X + 'px', top: Y + 'px', width: W + 'px', height: H + 'px' });
        fx.style.setProperty('--rot', `rotate(${rot}deg)`);
        fx.style.transform = fx.classList.contains('fx--coil') ? '' : `rotate(${rot}deg)`;
        if (fx.hasAttribute('data-crop')) {
          fx.style.backgroundImage = `url("${img.currentSrc || img.src}")`;
          fx.style.backgroundSize = `${dw}px ${dh}px`;
          fx.style.backgroundPosition = `${ox - X}px ${oy - Y}px`;
          card.style.setProperty('--ox', ((ox + cx * dw) / cw * 100) + '%');
          card.style.setProperty('--oy', ((oy + cy * dh) / ch * 100) + '%');
        }
      });
    }
    cards.forEach(card => {
      const img = $('.pcard__media img', card);
      img.complete ? placeFx(card) : img.addEventListener('load', () => placeFx(card));
      // real clip hook: set data-video="assets/video/heaters.mp4"
      let video = null;
      if (card.dataset.video) {
        video = Object.assign(document.createElement('video'), { src: card.dataset.video, muted: true, playsInline: true, loop: true, preload: 'metadata' });
        $('.pcard__media', card).appendChild(video); card.classList.add('has-video');
      }
      const on = () => { card.classList.add('is-on'); video && video.play().catch(() => {}); };
      const off = () => { card.classList.remove('is-on'); if (video) { video.pause(); video.currentTime = 0; } };
      card.addEventListener('mouseenter', on); card.addEventListener('mouseleave', off);
      card.addEventListener('focus', on); card.addEventListener('blur', off);
      card.addEventListener('touchstart', () => card.classList.contains('is-on') ? null : on(), { passive: true });
    });
    handlers.fxLayout = () => cards.forEach(placeFx);
  }

  /* ---------- planning cards: background swap ---------- */
  {
    const sec = $('#planning');
    const layers = Object.fromEntries($$('[data-bg]', sec).map(l => [l.dataset.bg, l]));
    $$('.tcard', sec).forEach(c => {
      const t = c.dataset.target;
      const on = () => { sec.dataset.active = t; Object.values(layers).forEach(l => l.classList.toggle('is-active', l === layers[t])); };
      const off = () => { delete sec.dataset.active; Object.values(layers).forEach(l => l.classList.remove('is-active')); };
      c.addEventListener('mouseenter', on); c.addEventListener('focus', on);
      c.addEventListener('mouseleave', off); c.addEventListener('blur', off);
    });
  }

  /* ---------- reveal on enter ---------- */
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { threshold: .15 });
  $$('.reveal').forEach(el => io.observe(el));

  /* ---------- nav theme, sub-nav, hero parallax, CTA ---------- */
  const nav = $('[data-nav]');
  const sub = $('[data-subnav]');
  const subLinks = $$('a', sub);
  const themed = $$('[data-theme=dark]');
  const subSecs = $$('[data-subnav-key]');
  const hero = $('.hero'), heroBg = $('.hero__bg'), heroCopy = $('.hero__copy'), heroGlow = $('.hero__glow');
  const cta = $('[data-cta]'), foot = $('.foot');
  function chrome() {
    const y = 40;
    const dark = themed.some(s => { const r = s.getBoundingClientRect(); return r.top <= y && r.bottom > y; });
    nav.classList.toggle('is-light', !dark);
    // sub-nav: visible between hero and CTA
    const hr = hero.getBoundingClientRect(), cr = cta.getBoundingClientRect();
    const show = hr.bottom < vh * .5 && cr.top > vh * .85;
    sub.classList.toggle('is-visible', show);
    let key = null;
    subSecs.forEach(s => { const r = s.getBoundingClientRect(); if (r.top <= vh * .5 && r.bottom > vh * .5) key = s.dataset.subnavKey; });
    subLinks.forEach(a => a.classList.toggle('is-active', a.dataset.key === key));
    // hero depth: background, glow and copy drift at different rates
    if (hr.bottom > 0 && !RM) {
      const k = clamp(-hr.top / hr.height);
      heroBg.style.transform = `translate3d(0,${k * 12}%,0) scale(${1 + k * .06})`;
      heroGlow.style.transform = `translate3d(0,${k * 30}vh,0)`;
      heroCopy.style.transform = `translate3d(0,${k * -60}px,0)`;
      heroCopy.style.opacity = (1 - k * 1.4).toFixed(3);
    }
    // CTA field grows as it enters
    const ck = clamp((vh - cr.top) / (cr.height + vh * .2));
    cta.style.setProperty('--cta', eout(ck).toFixed(3));
  }

  /* ---------- main loop ---------- */
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(64, now - last); last = now;
    const k = RM ? 1 : 1 - Math.exp(-dt / 90);
    pins.forEach(pin => {
      pin.t = targetOf(pin);
      pin.p += (pin.t - pin.p) * k;
      if (Math.abs(pin.t - pin.p) < 1e-4) pin.p = pin.t;
      handlers[pin.key] && handlers[pin.key](pin.p);
    });
    chrome();
    requestAnimationFrame(frame);
  }
  function resize() {
    measure(); handlers.mountLayout(); handlers.heaterFit(); handlers.fxLayout();
  }
  addEventListener('resize', resize);
  resize();
  pins.forEach(pin => { pin.p = pin.t = targetOf(pin); });
  requestAnimationFrame(frame);

  // debug hook for verification: window.__sc.jump(sectionId, progress)
  window.__sc = {
    jump(id, p) { const el = document.getElementById(id); const r = el.getBoundingClientRect(); scrollTo(0, scrollY + r.top + p * (r.height - innerHeight)); pins.forEach(x => x.p = x.t = targetOf(x)); },
  };
})();
