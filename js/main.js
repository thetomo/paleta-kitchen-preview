/* Paleta Kitchen — hero canvas scrub, menu tabs, metre scroll, reveals, forms */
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
    const ctx = canvas.getContext('2d');
    const images = new Array(FRAME_COUNT);
    let current = -1;

    const draw = (i) => {
      const img = images[i];
      if (!img || !img.complete || i === current) return;
      current = i;
      const cw = canvas.width, ch = canvas.height;
      const s = Math.min(cw / img.width, ch / img.height);
      const w = img.width * s, h = img.height * s;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, cw, ch);
      ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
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
        // re-draw if the currently displayed frame just arrived
        if (i === pending) { current = -1; draw(i); }
      };
      setTimeout(() => { img.src = framePath(i); }, rank * 15);
      images[i] = img;
    });

    let pending = 0;
    const nearest = (i) => { // nearest loaded frame at or below i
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
    // Reduced motion / no GSAP: static payoff frame + all copy visible via CSS class
    document.body.classList.add('no-scrub');
    if (poster) poster.src = (document.body.dataset.root || '.') + `/frames/${frameDir}/0043.webp`;
    document.querySelectorAll('.hero-stage').forEach((el, i) => { if (i === 0 || i === 2) el.classList.add('active'); });
  }

  /* ---------- Section reveals ---------- */
  if (hasGsap && !reduceMotion) {
    document.querySelectorAll('.reveal').forEach((el) => {
      gsap.to(el, {
        opacity: 1, y: 0, duration: 0.4, ease: 'back.out(1.4)',
        scrollTrigger: { trigger: el, start: 'top 85%' },
      });
    });
    document.querySelectorAll('[data-parallax]').forEach((el) => {
      gsap.to(el, {
        yPercent: -8, ease: 'none',
        scrollTrigger: { trigger: el, scrub: true },
      });
    });
    // Metre platter horizontal drift
    const track = document.querySelector('.metre-track');
    if (track && track.scrollWidth > track.clientWidth) {
      gsap.to(track, {
        x: () => -(track.scrollWidth - track.clientWidth),
        ease: 'none',
        scrollTrigger: { trigger: '.metre', start: 'top 20%', end: '+=120%', scrub: 0.5 },
      });
    }
  } else {
    document.querySelectorAll('.reveal').forEach((el) => el.classList.remove('reveal'));
    const track = document.querySelector('.metre-track');
    if (track) { track.style.overflowX = 'auto'; }
  }

  /* ---------- Menu tabs ---------- */
  const tabs = document.querySelectorAll('.menu-tab');
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      tabs.forEach((t) => { t.classList.remove('active'); t.setAttribute('aria-selected', 'false'); });
      tab.classList.add('active');
      tab.setAttribute('aria-selected', 'true');
      document.querySelectorAll('.menu-panel').forEach((p) =>
        p.classList.toggle('active', p.id === tab.getAttribute('aria-controls')));
    });
  });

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
          method: 'POST',
          headers: { Accept: 'application/json' },
          body: new FormData(form),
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
    const hero = document.querySelector('.hero');
    new IntersectionObserver(([e]) => bar.classList.toggle('visible', !e.isIntersecting),
      { rootMargin: '-30% 0px 0px 0px' }).observe(hero);
  }
})();
