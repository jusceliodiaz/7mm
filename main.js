(() => {
  document.documentElement.classList.add('js');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const yearEl = $('[data-year]');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------- Header: solid after scroll ---------- */
  const header = $('[data-header]');
  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 24);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Mobile menu ---------- */
  const toggle = $('[data-menu-toggle]');
  const nav = $('[data-nav]');
  const setMenu = (open) => {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.querySelector('.sr').textContent = open ? 'Close menu' : 'Menu';
    nav.classList.toggle('is-open', open);
    document.body.classList.toggle('menu-open', open);
  };
  toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); toggle.focus(); }
  });
  window.matchMedia('(min-width: 901px)').addEventListener('change', (m) => { if (m.matches) setMenu(false); });

  /* ---------- Active section in nav ---------- */
  const navLinks = $$('.nav ul a');
  const sections = navLinks.map((a) => document.getElementById(a.hash.slice(1))).filter(Boolean);
  const sio = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      navLinks.forEach((a) => {
        if (a.hash === '#' + en.target.id) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  sections.forEach((s) => sio.observe(s));

  /* ---------- Reveal on scroll ---------- */
  const rio = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add('is-in'); rio.unobserve(en.target); }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  $$('.reveal').forEach((el) => rio.observe(el));

  /* ---------- Video: play only while visible; respect user pause & reduced motion ---------- */
  const userPaused = new WeakSet();
  const heroVid = $('.hero-video');
  if (heroVid && reduce) { heroVid.removeAttribute('autoplay'); heroVid.pause(); }

  const vio = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      const v = en.target;
      if (en.isIntersecting && !reduce && !userPaused.has(v)) {
        if (v.preload === 'none') v.preload = 'auto';
        v.play().catch(() => {});
      } else {
        v.pause();
      }
    });
  }, { threshold: 0.25 });
  $$('[data-inview]').forEach((v) => vio.observe(v));
  if (heroVid) vio.observe(heroVid);

  // pause/play buttons control the nearest video (hero, or the motion player)
  $$('[data-media-toggle]').forEach((btn) => {
    const scope = btn.closest('.hero, .cinema');
    const v = scope && $('video', scope);
    if (!v) return;
    const sync = () => {
      const paused = v.paused;
      btn.setAttribute('aria-pressed', String(paused));
      btn.setAttribute('aria-label', (paused ? 'Play ' : 'Pause ') + (scope.classList.contains('hero') ? 'background video' : 'video'));
    };
    if (reduce) userPaused.add(v);
    btn.addEventListener('click', () => {
      if (v.paused) { userPaused.delete(v); v.play().catch(() => {}); }
      else { userPaused.add(v); v.pause(); }
    });
    v.addEventListener('play', sync);
    v.addEventListener('pause', sync);
    sync();
  });

  /* ---------- Motion: Day / Night / Rain ---------- */
  const condVideo = $('[data-cond-video]');
  const condWrap = $('[data-cond-wrap]');
  const condBtns = $$('[data-cond]');
  condBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.getAttribute('aria-pressed') === 'true') return;
      condBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      const name = btn.dataset.cond;
      const t = condVideo.currentTime || 0;
      const keepPaused = userPaused.has(condVideo) || reduce;
      condWrap.classList.add('is-swapping');
      setTimeout(() => {
        condVideo.poster = `assets/video/${name}_poster.jpg`;
        condVideo.src = `assets/video/${name}-m.mp4`;
        condVideo.addEventListener('loadeddata', function once() {
          condVideo.removeEventListener('loadeddata', once);
          try { condVideo.currentTime = Math.min(t, (condVideo.duration || 10) - 0.1); } catch (_) {}
          if (!keepPaused) condVideo.play().catch(() => {});
          condWrap.classList.remove('is-swapping');
        });
        condVideo.load();
      }, reduce ? 0 : 300);
    });
  });

  /* ---------- Hull colour picker (radio group, arrow keys) ---------- */
  const hull = $('[data-hull]');
  if (hull) {
    const imgs = $$('[data-hull-img]', hull);
    const picks = $$('[data-hull-pick]', hull);
    const nameEl = $('[data-hull-name]', hull);
    const select = (btn) => {
      const key = btn.dataset.hullPick;
      picks.forEach((p) => {
        const on = p === btn;
        p.setAttribute('aria-checked', String(on));
        p.tabIndex = on ? 0 : -1;
      });
      imgs.forEach((im) => {
        const on = im.dataset.hullImg === key;
        if (on) im.loading = 'eager';
        im.classList.toggle('is-on', on);
      });
      nameEl.textContent = $('.sr', btn).textContent;
    };
    picks.forEach((p, i) => {
      p.tabIndex = p.getAttribute('aria-checked') === 'true' ? 0 : -1;
      p.addEventListener('click', () => select(p));
      p.addEventListener('keydown', (e) => {
        const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!dir) return;
        e.preventDefault();
        const next = picks[(i + dir + picks.length) % picks.length];
        select(next); next.focus();
      });
    });
    // warm the other hull renders once the block is near
    new IntersectionObserver((en, obs) => {
      if (en[0].isIntersecting) { imgs.forEach((im) => (im.loading = 'eager')); obs.disconnect(); }
    }, { rootMargin: '600px' }).observe(hull);
  }

  /* ---------- Lightbox ---------- */
  const lb = $('[data-lightbox]');
  const zooms = $$('.zoom[data-full]');
  if (lb && zooms.length && typeof lb.showModal === 'function') {
    const lbImg = $('[data-lb-img]', lb);
    const lbCap = $('[data-lb-cap]', lb);
    let idx = 0, opener = null, group = zooms;

    zooms.forEach((z) => {
      const alt = $('img', z)?.alt;
      if (alt && !z.hasAttribute('aria-label')) z.setAttribute('aria-label', 'Open full size: ' + alt);
    });

    const show = (i) => {
      idx = (i + group.length) % group.length;
      const z = group[idx];
      const thumb = $('img', z);
      lbImg.src = z.dataset.full;
      lbImg.alt = thumb ? thumb.alt : '';
      const title = z.closest('figure')?.querySelector('figcaption span')?.textContent || '';
      lbCap.innerHTML = '';
      const a = document.createElement('span'); a.textContent = title;
      const b = document.createElement('span'); b.textContent = `${idx + 1} / ${group.length}`;
      lbCap.append(a, b);
    };
    zooms.forEach((z) => z.addEventListener('click', () => {
      opener = z;
      group = $$('.zoom[data-full]', z.closest('[data-lb-group]') || document);
      show(group.indexOf(z));
      lb.showModal();
    }));
    $('[data-lb-prev]', lb).addEventListener('click', () => show(idx - 1));
    $('[data-lb-next]', lb).addEventListener('click', () => show(idx + 1));
    $('[data-lb-close]', lb).addEventListener('click', () => lb.close());
    lb.addEventListener('click', (e) => { if (e.target === lb) lb.close(); });
    lb.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') show(idx + 1);
      if (e.key === 'ArrowLeft') show(idx - 1);
    });
    lb.addEventListener('close', () => { lbImg.removeAttribute('src'); opener?.focus(); });
  }
})();
