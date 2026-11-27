(() => {
  const root = document.documentElement;
  root.classList.add('js');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(pointer: fine)').matches;

  const yearEl = document.querySelector('[data-year]');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------- Hero horizon: pointer tilts it like an attitude indicator ---------- */
  const hero = document.querySelector('[data-hero]');
  const att = document.querySelector('[data-att]');
  if (hero) {
    let target = 0, current = 0, raf = 0;
    // Cap the tilt by how far the edges travel (px), not by angle,
    // so ultrawide screens don't swing 100px+ at the edges.
    const EDGE_TRAVEL = 34;
    const maxDeg = () => Math.min(3, Math.atan(EDGE_TRAVEL / (hero.clientWidth / 2)) * 180 / Math.PI);

    const apply = () => {
      const w = hero.clientWidth, h = hero.clientHeight;
      const rad = current * Math.PI / 180;
      const d = Math.tan(rad) * (w / 2);
      hero.style.setProperty('--tilt', current.toFixed(3) + 'deg');
      hero.style.setProperty('--yl', (h / 2 - d).toFixed(1) + 'px');
      hero.style.setProperty('--yr', (h / 2 + d).toFixed(1) + 'px');
      if (att) att.textContent = (current >= 0 ? '+' : '') + current.toFixed(1);
    };

    const tick = () => {
      current += (target - current) * 0.08;
      apply();
      if (Math.abs(target - current) > 0.005) raf = requestAnimationFrame(tick);
      else raf = 0;
    };
    const go = () => { if (!raf) raf = requestAnimationFrame(tick); };

    if (fine && !reduce) {
      hero.addEventListener('pointermove', (e) => {
        const r = hero.getBoundingClientRect();
        target = ((e.clientX - r.left) / r.width - 0.5) * 2 * maxDeg();
        go();
      });
      hero.addEventListener('pointerleave', () => { target = 0; go(); });
    }
    window.addEventListener('resize', apply, { passive: true });
    apply();
  }

  /* ---------- Nav colour + rail readout ----------
     Page order: hero → Sea → waterline → Air → the rest.
     The rail reads depth through Sea, rising to 0 at the waterline, then altitude through Air. */
  const nav = document.querySelector('[data-nav]');
  const rail = document.querySelector('.rail');
  const heroEl = document.querySelector('[data-hero]');
  const waterline = document.querySelector('[data-waterline]');
  const seaSec = document.getElementById('sea');
  const airSec = document.getElementById('air');
  const zoned = Array.from(document.querySelectorAll('main > [data-zone]'));
  const railLabel = document.querySelector('[data-rail-label]');
  const railValue = document.querySelector('[data-rail-value]');
  const railUnit = document.querySelector('[data-rail-unit]');
  const scale = document.querySelector('.rail-scale');
  const fmt = new Intl.NumberFormat('en-US');
  const clamp01 = (v) => Math.max(0, Math.min(1, v));

  // which colour zone sits under a given viewport y
  const zoneAt = (vy, forRail = false) => {
    const hr = heroEl.getBoundingClientRect();
    if (vy >= hr.top && vy < hr.bottom) return forRail ? 'hero' : 'air'; // nav sits on light sky; rail straddles the photo
    const wr = waterline.getBoundingClientRect();
    if (vy >= wr.top && vy < wr.bottom) return vy < wr.top + wr.height / 2 ? 'sea' : 'air';
    for (const el of zoned) {
      const r = el.getBoundingClientRect();
      if (vy >= r.top && vy < r.bottom) return el.dataset.zone;
    }
    return 'sea';
  };

  let ticking = false;
  const onScroll = () => {
    ticking = false;
    const y = window.scrollY;
    const vh = window.innerHeight;
    nav.classList.toggle('is-scrolled', y > 40);

    const navZone = zoneAt(40);
    if (document.body.dataset.zone !== navZone) document.body.dataset.zone = navZone;

    const probe = vh * 0.5;                          // viewport line the rail points at
    const seaTop = seaSec.getBoundingClientRect().top;
    const wr = waterline.getBoundingClientRect();
    const wlMid = wr.top + wr.height / 2;
    const airBottom = airSec.getBoundingClientRect().bottom;

    // visible from the hero through the end of Air
    rail.classList.toggle('is-on', probe < airBottom);
    rail.dataset.zone = zoneAt(probe, true);

    if (probe < wlMid) {
      // hero sits at the surface (0.00), the Sea section dives and comes back up to the waterline
      const t = clamp01((probe - seaTop) / Math.max(1, wlMid - seaTop));
      railLabel.textContent = 'DEPTH';
      railValue.textContent = (Math.sin(Math.PI * t) * 4.2).toFixed(2);
      railUnit.textContent = 'M';
    } else {
      const t = clamp01((probe - wlMid) / Math.max(1, airBottom - wlMid));
      const ft = Math.round(t * 41000 / 100) * 100;
      railLabel.textContent = 'ALT';
      railValue.textContent = fmt.format(ft).replace(/,/g, ' ');
      railUnit.textContent = 'FT';
    }
    if (scale) scale.style.setProperty('--rail-shift', (-(y * 0.15) % 50).toFixed(1) + 'px');
  };
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  onScroll();

  /* ---------- Reveal on scroll ---------- */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

  /* ---------- Play videos only while visible ---------- */
  const vids = document.querySelectorAll('[data-inview], [data-cond-video]');
  const vio = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      const v = en.target;
      if (en.isIntersecting && !reduce) {
        if (v.preload === 'none') v.preload = 'auto';
        v.play().catch(() => {});
      } else {
        v.pause();
      }
    });
  }, { threshold: 0.25 });
  vids.forEach((v) => vio.observe(v));

  const heroVid = document.querySelector('[data-hero-sea] video');
  if (heroVid && reduce) heroVid.pause();

  /* ---------- Conditions: Day / Night / Rain ---------- */
  const condVideo = document.querySelector('[data-cond-video]');
  const condBtns = document.querySelectorAll('[data-cond]');
  condBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.getAttribute('aria-pressed') === 'true') return;
      condBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      const name = btn.dataset.cond;
      const t = condVideo.currentTime || 0;
      const wrap = condVideo.parentElement;
      wrap.classList.add('is-swapping');
      setTimeout(() => {
        condVideo.poster = `assets/video/${name}_poster.jpg`;
        condVideo.src = `assets/video/${name}-m.mp4`;
        condVideo.addEventListener('loadeddata', function once() {
          condVideo.removeEventListener('loadeddata', once);
          try { condVideo.currentTime = Math.min(t, (condVideo.duration || 10) - 0.1); } catch (_) {}
          if (!reduce) condVideo.play().catch(() => {});
          wrap.classList.remove('is-swapping');
        });
        condVideo.load();
      }, reduce ? 0 : 300);
    });
  });

  /* ---------- Lightbox for zoomable renders ---------- */
  const lb = document.querySelector('[data-lightbox]');
  const allZooms = Array.from(document.querySelectorAll('.zoom[data-full]'));
  if (lb && allZooms.length && typeof lb.showModal === 'function') {
    const lbImg = lb.querySelector('[data-lb-img]');
    const lbCap = lb.querySelector('[data-lb-cap]');
    let idx = 0, opener = null, zooms = allZooms;
    // browse only within the opener's group (Air section or Gallery), skipping filtered-out frames
    const groupOf = (z) => {
      const g = z.closest('[data-lb-group]') || document;
      return Array.from(g.querySelectorAll('.zoom[data-full]')).filter((el) => !el.closest('[hidden]'));
    };
    const show = (i) => {
      idx = (i + zooms.length) % zooms.length;
      const z = zooms[idx];
      const thumb = z.querySelector('img');
      lbImg.src = z.dataset.full;
      lbImg.alt = thumb ? thumb.alt : '';
      const cap = z.closest('figure')?.querySelector('figcaption span');
      lbCap.textContent = `${cap ? cap.textContent : ''}  ·  ${idx + 1} / ${zooms.length}`;
    };
    allZooms.forEach((z) => z.addEventListener('click', () => {
      opener = z; zooms = groupOf(z); show(zooms.indexOf(z)); lb.showModal();
    }));
    lb.querySelector('[data-lb-prev]').addEventListener('click', () => show(idx - 1));
    lb.querySelector('[data-lb-next]').addEventListener('click', () => show(idx + 1));
    lb.querySelector('[data-lb-close]').addEventListener('click', () => lb.close());
    lb.addEventListener('click', (e) => { if (e.target === lb) lb.close(); });
    lb.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') show(idx + 1);
      if (e.key === 'ArrowLeft') show(idx - 1);
    });
    lb.addEventListener('close', () => { lbImg.removeAttribute('src'); opener?.focus(); });
  }

  /* ---------- Gallery filter ---------- */
  const gal = document.querySelector('[data-gallery]');
  const filters = document.querySelectorAll('[data-filter]');
  filters.forEach((btn) => btn.addEventListener('click', () => {
    const f = btn.dataset.filter;
    filters.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    gal.querySelectorAll('.gal-item').forEach((it) => { it.hidden = f !== 'all' && it.dataset.cat !== f; });
    gal.classList.remove('is-filtering'); void gal.offsetWidth; gal.classList.add('is-filtering');
  }));

  /* ---------- Hull colour picker ---------- */
  const hull = document.querySelector('[data-hull]');
  if (hull) {
    const imgs = hull.querySelectorAll('[data-hull-img]');
    const picks = hull.querySelectorAll('[data-hull-pick]');
    const nameEl = hull.querySelector('[data-hull-name]');
    const select = (btn) => {
      const key = btn.dataset.hullPick;
      picks.forEach((p) => {
        const on = p === btn;
        p.setAttribute('aria-checked', String(on));
        p.tabIndex = on ? 0 : -1;
      });
      imgs.forEach((im) => {
        if (im.dataset.hullImg === key) { im.loading = 'eager'; im.classList.add('is-on'); }
        else im.classList.remove('is-on');
      });
      nameEl.textContent = btn.querySelector('.sr').textContent;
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
    // warm the other hull images once the section is near
    new IntersectionObserver((en, obs) => {
      if (en[0].isIntersecting) { imgs.forEach((im) => (im.loading = 'eager')); obs.disconnect(); }
    }, { rootMargin: '600px' }).observe(hull);
  }
})();
