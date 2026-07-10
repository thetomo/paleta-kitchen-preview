/* Paleta Kitchen — hero canvas scrub, menu jump-nav, metre scroll, reveals, forms */
(function () {
  'use strict';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGsap = typeof gsap !== 'undefined';
  if (hasGsap) gsap.registerPlugin(ScrollTrigger);

  /* ---------- Hero frame sequence ---------- */
  const FRAME_COUNT = 85;
  const canvas = document.getElementById('hero-canvas');
  const poster = document.querySelector('.hero-poster');
  const frameDir = (window.innerWidth <= 720 ? '720' : '1600');
  const framePath = (i) => `${document.body.dataset.root || '.'}/frames/${frameDir}/${String(i + 1).padStart(4, '0')}.webp`;

  if (canvas && hasGsap && !reduceMotion) {
    document.body.classList.remove('no-scrub');
    const ctx = canvas.getContext('2d');
    const images = new Array(FRAME_COUNT);
    let current = -1;
    let pending = 0;

    // Draw food in the upper ~62% of the viewport; copy owns the lower third.
    const draw = (i) => {
      const img = images[i];
      if (!img || !img.complete || i === current) return;
      current = i;
      const cw = canvas.width, ch = canvas.height;
      const zone = ch * 0.68;
      const s = Math.min(cw / img.width, zone / img.height);
      const w = img.width * s, h = img.height * s;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, cw, ch);
      ctx.drawImage(img, (cw - w) / 2, Math.max(0, zone - h) / 2 + ch * 0.04, w, h);
    };

    const size = () => {
      canvas.width = canvas.clientWidth * Math.min(devicePixelRatio, 2);
      canvas.height = canvas.clientHeight * Math.min(devicePixelRatio, 2);
      const c = current; current = -1; if (c >= 0) draw(c);
    };
    addEventListener('resize', size);

    // Progressive load: keyframes first, then fill.
    const order = [];
    for (let step = 8; step >= 1; step = step >> 1)
      for (let i = 0; i < FRAME_COUNT; i += step)
        if (!order.includes(i)) order.push(i);
    let loaded = 0;
    order.forEach((i, rank) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        if (++loaded === Math.ceil(FRAME_COUNT * 0.15) && poster) {
          poster.style.display = 'none';
          canvas.style.display = 'block';
          size(); draw(0);
        }
        if (i === pending) { current = -1; draw(i); }
      };
      setTimeout(() => { img.src = framePath(i); }, rank * 15);
      images[i] = img;
    });

    const nearest = (i) => {
      for (let d = 0; d < FRAME_COUNT; d++) {
        if (images[i - d] && images[i - d].complete) return i - d;
        if (images[i + d] && images[i + d].complete) return i + d;
      }
      return 0;
    };

    const stages = document.querySelectorAll('.hero-stage');
    const RANGES = [[0, 25], [26, 60], [61, 84]];
    const state = { frame: 0 };
    gsap.to(state, {
      frame: FRAME_COUNT - 1,
      ease: 'none',
      scrollTrigger: {
        trigger: '.hero',
        start: 'top top',
        end: '+=250%',
        scrub: 0.4,
        pin: '.hero-pin',
        onUpdate: () => {
          const i = Math.round(state.frame);
          pending = i;
          draw(nearest(i));
          stages.forEach((el, s) =>
            el.classList.toggle('active', i >= RANGES[s][0] && i <= RANGES[s][1]));
          const hint = document.querySelector('.scroll-hint');
          if (hint) hint.style.opacity = i > 4 ? 0 : 1;
        },
      },
    });
    stages[0] && stages[0].classList.add('active');
  } else {
    // Reduced motion / no GSAP: static hero, stages in normal flow (no overlap).
    if (poster) poster.src = (document.body.dataset.root || '.') + `/frames/${frameDir}/0043.webp`;
  }

  /* ---------- Section reveals & parallax ---------- */
  if (hasGsap && !reduceMotion) {
    document.querySelectorAll('.reveal').forEach((el) => {
      gsap.to(el, {
        opacity: 1, y: 0, duration: 0.4, ease: 'back.out(1.4)',
        scrollTrigger: { trigger: el, start: 'top 85%' },
      });
    });
    document.querySelectorAll('[data-parallax]').forEach((el) => {
      gsap.to(el, { yPercent: -8, ease: 'none', scrollTrigger: { trigger: el, scrub: true } });
    });
    const track = document.querySelector('.metre-track');
    if (track && track.scrollWidth > track.clientWidth) {
      gsap.to(track, {
        x: () => -(track.scrollWidth - track.clientWidth),
        ease: 'none',
        scrollTrigger: { trigger: '.metre', start: 'top 15%', end: '+=120%', scrub: 0.5 },
      });
    }
  } else {
    document.querySelectorAll('.reveal').forEach((el) => el.classList.remove('reveal'));
    const scroller = document.querySelector('.metre-scroller');
    if (scroller) scroller.style.overflowX = 'auto';
  }

  /* ---------- Scroll-spy: header nav + menu category bar ---------- */
  const spy = (links, getTarget) => {
    const map = new Map();
    links.forEach((a) => {
      const t = getTarget(a);
      if (t) map.set(t, a);
    });
    if (!map.size) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const a = map.get(e.target);
        if (!a) return;
        links.forEach((l) => l.classList.remove('active'));
        a.classList.add('active');
      });
    }, { rootMargin: '-35% 0px -55% 0px' });
    map.forEach((_, t) => io.observe(t));
  };
  spy([...document.querySelectorAll('.main-nav a')],
    (a) => document.querySelector(a.getAttribute('href')));
  spy([...document.querySelectorAll('.menu-cats a')],
    (a) => document.querySelector(a.getAttribute('href')));

  /* ---------- Language toggle keeps your place ---------- */
  const lang = document.querySelector('.lang-toggle');
  if (lang) {
    const base = lang.getAttribute('href');
    const sync = () => { lang.href = base + location.hash; };
    addEventListener('hashchange', sync);
    lang.addEventListener('click', () => {
      const active = document.querySelector('.main-nav a.active');
      if (!location.hash && active) lang.href = base + active.getAttribute('href');
    });
  }

  /* ---------- Forms (relay endpoint TBC; graceful fallback) ---------- */
  document.querySelectorAll('form[data-form]').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const msg = form.querySelector('.form-msg');
      if (form.querySelector('.hp input') && form.querySelector('.hp input').value) return;
      const btn = form.querySelector('button[type=submit]');
      btn.disabled = true;
      try {
        const endpoint = form.dataset.endpoint;
        if (!endpoint) throw new Error('no endpoint configured yet');
        const res = await fetch(endpoint, {
          method: 'POST', headers: { Accept: 'application/json' }, body: new FormData(form),
        });
        if (!res.ok) throw new Error(res.statusText);
        msg.textContent = msg.dataset.ok;
        msg.className = 'form-msg ok';
        form.reset();
      } catch {
        msg.textContent = msg.dataset.err;
        msg.className = 'form-msg err';
      } finally {
        btn.disabled = false;
      }
    });
  });

  /* ---------- Mobile sticky bar appears after hero ---------- */
  const bar = document.querySelector('.mobile-bar');
  if (bar) {
    new IntersectionObserver(([e]) => bar.classList.toggle('visible', !e.isIntersecting),
      { rootMargin: '-30% 0px 0px 0px' }).observe(document.querySelector('.hero'));
  }
})();
