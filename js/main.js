/* ==========================================================================
   Muzo — Portfolio interactions & animation
   Libraries (CDN): GSAP 3 + ScrollTrigger + Flip, Lenis.
   Tweak timings in CONFIG below. Every animation block is commented.
   ========================================================================== */
(() => {
  'use strict';

  /* ------------------------------------------------------------------------
     CONFIG: all timings / easings / thresholds in one place
     ------------------------------------------------------------------------ */
  const CONFIG = {
    lenisLerp: 0.1,                 // smooth-scroll inertia (lower = floatier)
    fontsTimeout: 1500,             // max wait for webfonts before splitting text (ms)
    preloader: {
      storageKey: 'muzo-preloaded', // sessionStorage flag → runs once per session
      count: 0.85,                  // 0 → 100% counter duration (s)
      nameIn: 0.55,                 // letters slide up
      nameOut: 0.35,                // letters slide out
      wipe: 0.6,                    // panel wipes upward
    },
    hero: { name: 1.4, portrait: 1.6, items: 0.9, stagger: 0.06, portraitParallax: 12 },
    reveal: { duration: 1.0, stagger: 0.08, ease: 'expo.out', start: 'top 85%' },
    fade: { duration: 0.9, y: 30, stagger: 0.08, ease: 'power3.out', start: 'top 88%' },
    image: { duration: 1.3, scaleFrom: 1.15, ease: 'expo.inOut' },
    cursor: { dot: 0.12, ring: 0.45 }, // follow lag (s)
    magnetic: { strength: 0.35, duration: 0.7 },
    work: { scrub: 1, breakpoint: '(min-width: 1024px) and (prefers-reduced-motion: no-preference)' },
    counter: { duration: 2, ease: 'power2.out' },
    header: { glassAt: 50, hideAfter: 120 },
    toastMs: 1800,
    flip: { duration: 0.6, ease: 'power3.inOut' },
  };

  /* ------------------------------------------------------------------------
     Helpers & environment
     ------------------------------------------------------------------------ */
  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const pad = (n) => String(n).padStart(2, '0');
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE_POINTER = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const hasGSAP = !!(window.gsap && window.ScrollTrigger);
  const hasFlip = hasGSAP && !!window.Flip;

  if (hasGSAP) {
    window.__muzoReady = true;           // tells the <head> safety net we're alive
    gsap.registerPlugin(ScrollTrigger);
    if (hasFlip) gsap.registerPlugin(Flip);
  } else {
    // GSAP failed to load: show everything statically, no preloader.
    root.classList.remove('js');
    root.classList.add('preloaded');
  }

  let lenis = null;

  /** Scroll to a number (px) or element, smoothly when allowed. */
  function scrollToTarget(target) {
    if (lenis) { lenis.scrollTo(target, { duration: 1.4 }); return; }
    const behavior = REDUCED ? 'auto' : 'smooth';
    if (typeof target === 'number') window.scrollTo({ top: target, behavior });
    else target.scrollIntoView({ behavior, block: 'start' });
  }

  /* ------------------------------------------------------------------------
     Images: show the styled placeholder (.media::after) when a file is missing
     ------------------------------------------------------------------------ */
  function initImages() {
    $$('.media img').forEach((img) => {
      const box = img.closest('.media');
      const fail = () => box && box.classList.add('is-missing');
      if (img.complete && img.naturalWidth === 0) fail();
      img.addEventListener('error', fail, { once: true });
      // No ScrollTrigger.refresh() per image: every <img> has width/height, so layout
      // never shifts, and refreshing mid-pin (lazy images in the carousel) glitches it.
    });
  }

  /* ------------------------------------------------------------------------
     Smooth scroll (Lenis) wired into ScrollTrigger + GSAP ticker
     ------------------------------------------------------------------------ */
  function initLenis() {
    if (REDUCED || !window.Lenis) return;
    lenis = new Lenis({ lerp: CONFIG.lenisLerp, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  /* In-page anchor links: smooth scroll + move keyboard focus to the target */
  function initAnchors() {
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href^="#"]');
      if (!a) return;
      const id = a.getAttribute('href');
      if (id.length < 2) return;
      const target = document.getElementById(id.slice(1));
      if (!target) return;
      e.preventDefault();
      closeMenu(false);
      scrollToTarget(id === '#top' ? 0 : target);
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    });
  }

  /* ------------------------------------------------------------------------
     1. PRELOADER: counter 0→100, name slides up/out, panel wipes upward.
        Resolves early (as the wipe starts) so the hero intro overlaps it.
     ------------------------------------------------------------------------ */
  function runPreloader() {
    return new Promise((resolve) => {
      const el = $('.preloader');
      let seen = false;
      try { seen = !!sessionStorage.getItem(CONFIG.preloader.storageKey); } catch (e) { /* storage blocked */ }
      if (!el || seen || REDUCED || root.classList.contains('preloaded')) {
        root.classList.add('preloaded');
        resolve();
        return;
      }

      const C = CONFIG.preloader;
      const num = $('.preloader__num', el);
      const chars = $$('.preloader__name span', el);
      const bar = $('.preloader__bar span', el);
      const counter = { v: 0 };

      if (lenis) lenis.stop();
      document.body.style.overflow = 'hidden';
      gsap.set(chars, { yPercent: 110 });

      const tl = gsap.timeline({
        onComplete() {
          try { sessionStorage.setItem(C.storageKey, '1'); } catch (e) { /* ignore */ }
          root.classList.add('preloaded');
          document.body.style.overflow = '';
          if (lenis) lenis.start();
        },
      });

      tl.to(counter, { v: 100, duration: C.count, ease: 'power2.inOut', onUpdate: () => { num.textContent = Math.round(counter.v); } }, 0)
        .to(bar, { scaleX: 1, duration: C.count, ease: 'power2.inOut' }, 0)
        .to(chars, { yPercent: 0, duration: C.nameIn, stagger: 0.05, ease: 'expo.out' }, 0.1)
        .to(chars, { yPercent: -110, duration: C.nameOut, stagger: 0.04, ease: 'expo.in' }, C.count + 0.05)
        .to(el, { yPercent: -100, duration: C.wipe, ease: 'expo.inOut' }, '-=0.2')
        .add(resolve, '-=' + (C.wipe * 0.55));
    });
  }

  /* ------------------------------------------------------------------------
     6. HERO INTRO: name scales + fades in, portrait rises with a clip wipe,
        items stagger up. Then the portrait drifts slower than the page (parallax).
     ------------------------------------------------------------------------ */
  function heroIntro() {
    const name = $('.hero__name');
    const portrait = $('.hero__portrait');
    const items = $$('[data-hero]');
    if (REDUCED) { gsap.set([name, portrait, ...items], { opacity: 1 }); return; }
    const H = CONFIG.hero;
    gsap.timeline({ defaults: { ease: 'expo.out' } })
      .fromTo(name, { opacity: 0, scale: 1.12, yPercent: 18 }, { opacity: 1, scale: 1, yPercent: 0, duration: H.name })
      .fromTo(portrait, { opacity: 0, yPercent: 10, clipPath: 'inset(100% 0% 0% 0%)' }, { opacity: 1, yPercent: 0, clipPath: 'inset(0% 0% 0% 0%)', duration: H.portrait, ease: 'expo.inOut' }, 0.15)
      .fromTo($('img', portrait), { scale: 1.15 }, { scale: 1, duration: H.portrait + 0.4 }, 0.15)
      .fromTo(items, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: H.items, stagger: H.stagger, clearProps: 'transform' }, 0.25)
      .add(() => {
        gsap.set(portrait, { clearProps: 'clipPath' });
        gsap.to(portrait, {
          yPercent: H.portraitParallax, ease: 'none',
          scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
        });
      });
  }

  /* ------------------------------------------------------------------------
     3. CUSTOM CURSOR: dot + trailing ring; ring shows "View" on project media
     ------------------------------------------------------------------------ */
  function initCursor() {
    if (!FINE_POINTER || REDUCED) return;
    const cursor = $('.cursor');
    const dot = $('.cursor__dot');
    const ring = $('.cursor__ring');
    if (!cursor) return;
    root.classList.add('has-cursor');
    cursor.classList.add('is-hidden');

    const dx = gsap.quickTo(dot, 'x', { duration: CONFIG.cursor.dot, ease: 'power3' });
    const dy = gsap.quickTo(dot, 'y', { duration: CONFIG.cursor.dot, ease: 'power3' });
    const rx = gsap.quickTo(ring, 'x', { duration: CONFIG.cursor.ring, ease: 'power3' });
    const ry = gsap.quickTo(ring, 'y', { duration: CONFIG.cursor.ring, ease: 'power3' });

    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      cursor.classList.remove('is-hidden');
      dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY);
    }, { passive: true });

    document.addEventListener('pointerover', (e) => {
      const view = e.target.closest('[data-cursor="view"]');
      const hover = !view && e.target.closest('a, button, [data-magnetic], .filter');
      cursor.classList.toggle('is-view', !!view);
      cursor.classList.toggle('is-hover', !!hover);
    });
    document.documentElement.addEventListener('mouseleave', () => cursor.classList.add('is-hidden'));
  }

  /* ------------------------------------------------------------------------
     4. MAGNETIC BUTTONS: elements with [data-magnetic] lean toward the cursor
     ------------------------------------------------------------------------ */
  function initMagnetic() {
    if (!FINE_POINTER || REDUCED) return;
    const M = CONFIG.magnetic;
    $$('[data-magnetic]').forEach((el) => {
      const xTo = gsap.quickTo(el, 'x', { duration: M.duration, ease: 'elastic.out(1, 0.4)' });
      const yTo = gsap.quickTo(el, 'y', { duration: M.duration, ease: 'elastic.out(1, 0.4)' });
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        xTo((e.clientX - (r.left + r.width / 2)) * M.strength);
        yTo((e.clientY - (r.top + r.height / 2)) * M.strength);
      });
      el.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
    });
  }

  /* ------------------------------------------------------------------------
     5. TEXT REVEALS: small custom line splitter (no dependency).
        Words are measured, grouped into lines, each line masked and slid up.
        Re-splits on width change so lines stay correct.
     ------------------------------------------------------------------------ */
  function wrapWords(el) {
    const words = [];
    const makeWords = (text, factory) => {
      const frag = document.createDocumentFragment();
      text.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
        const w = factory();
        w.classList.add('word');
        w.textContent = part;
        frag.appendChild(w);
        words.push(w);
      });
      return frag;
    };
    Array.from(el.childNodes).forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        node.replaceWith(makeWords(node.textContent, () => document.createElement('span')));
      } else if (node.nodeType === Node.ELEMENT_NODE && node.tagName !== 'BR') {
        // e.g. <span class="accent">: each word keeps a shallow clone of the wrapper
        node.replaceWith(makeWords(node.textContent, () => node.cloneNode(false)));
      }
    });
    return words;
  }

  function splitLines(el) {
    if (el.dataset.splitSource === undefined) el.dataset.splitSource = el.innerHTML;
    else el.innerHTML = el.dataset.splitSource;

    const words = wrapWords(el);
    const lines = [];
    let lastTop = null;
    words.forEach((w) => {
      const top = w.offsetTop;
      if (lastTop === null || Math.abs(top - lastTop) > 3) { lines.push([]); lastTop = top; }
      lines[lines.length - 1].push(w);
    });

    el.textContent = '';
    lines.forEach((group) => {
      const mask = document.createElement('span');
      const inner = document.createElement('span');
      mask.className = 'line-mask';
      inner.className = 'line-inner';
      group.forEach((w, i) => {
        inner.appendChild(w);
        if (i < group.length - 1) inner.appendChild(document.createTextNode(' '));
      });
      mask.appendChild(inner);
      el.appendChild(mask);
    });
    return $$('.line-inner', el);
  }

  function initSplitReveals() {
    const els = $$('[data-split]');
    const R = CONFIG.reveal;

    // Reduced motion: simple fade, no splitting
    if (REDUCED) {
      els.forEach((el) => gsap.from(el, { opacity: 0, duration: 0.6, scrollTrigger: { trigger: el, start: R.start, once: true } }));
      return;
    }

    els.forEach((el) => {
      gsap.set(splitLines(el), { yPercent: 105 });
      ScrollTrigger.create({
        trigger: el,
        start: R.start,
        once: true,
        onEnter: () => {
          el.dataset.revealed = '1';
          gsap.to($$('.line-inner', el), { yPercent: 0, duration: R.duration, stagger: R.stagger, ease: R.ease });
        },
      });
    });

    // Re-split on width change (line breaks move)
    let lastW = window.innerWidth;
    window.addEventListener('resize', debounce(() => {
      if (window.innerWidth === lastW) return;
      lastW = window.innerWidth;
      els.forEach((el) => {
        const lines = splitLines(el);
        gsap.set(lines, { yPercent: el.dataset.revealed ? 0 : 105 });
      });
      ScrollTrigger.refresh();
    }, 250));
  }

  /* ------------------------------------------------------------------------
     7. IMAGE REVEALS: clip-path wipe + inner image scale 1.15 → 1
     ------------------------------------------------------------------------ */
  function initImageReveals() {
    const I = CONFIG.image;
    $$('[data-reveal-img]').forEach((box) => {
      const img = $('img', box);
      if (REDUCED) {
        gsap.from(box, { opacity: 0, duration: 0.6, scrollTrigger: { trigger: box, start: 'top 85%', once: true } });
        return;
      }
      gsap.timeline({ scrollTrigger: { trigger: box, start: 'top 85%', once: true } })
        .fromTo(box, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: I.duration, ease: I.ease })
        .fromTo(img, { scale: I.scaleFrom }, { scale: 1, duration: I.duration + 0.4, ease: 'expo.out' }, 0);
    });
  }

  /* ------------------------------------------------------------------------
     Generic stagger-in helper (used for services, grid, timeline, misc.)
     ------------------------------------------------------------------------ */
  function batchIn(selector, from = {}) {
    const items = $$(selector);
    if (!items.length) return;
    const F = CONFIG.fade;
    const start = REDUCED ? { opacity: 0 } : { opacity: 0, y: F.y, ...from };
    gsap.set(items, start);
    ScrollTrigger.batch(items, {
      start: F.start,
      once: true,
      onEnter: (batch) => gsap.to(batch, {
        opacity: 1, x: 0, y: 0, scale: 1,
        duration: REDUCED ? 0.5 : F.duration, stagger: F.stagger, ease: F.ease, overwrite: true,
        clearProps: 'transform',
      }),
    });
  }

  /* 8. SERVICES CARDS stagger in (hover effects are pure CSS) */
  function initServices() { batchIn('.service-card', { y: 60 }); }

  /* ------------------------------------------------------------------------
     9. SELECTED WORK
        Desktop: pinned horizontal scroll driven by ScrollTrigger.
        Mobile / reduced motion / no-JS: native swipe with scroll-snap.
        Counter "01 / 07" + prev/next buttons + arrow keys in both modes.
     ------------------------------------------------------------------------ */
  const work = { mode: 'native', st: null };

  function initWork() {
    const section = $('.work');
    if (!section) return;
    const viewport = $('.work__viewport', section);
    const track = $('.work__track', section);
    const cards = $$('.work-card', section);
    const currentEl = $('.work__current', section);
    const prevBtn = $('.work__prev', section);
    const nextBtn = $('.work__next', section);
    const total = cards.length;
    let current = -1;

    $('.work__total', section).textContent = pad(total);
    $('.count-badge', section).textContent = pad(total);

    const setCurrent = (i) => {
      i = clamp(i, 0, total - 1);
      if (i === current) return;
      current = i;
      currentEl.textContent = pad(i + 1);
      prevBtn.disabled = i === 0;
      nextBtn.disabled = i === total - 1;
    };
    setCurrent(0);

    const step = () => (cards[1] ? cards[1].offsetLeft - cards[0].offsetLeft : 1);

    const goTo = (i) => {
      i = clamp(i, 0, total - 1);
      if (work.mode === 'pinned' && work.st) {
        const st = work.st;
        scrollToTarget(st.start + (st.end - st.start) * (i / Math.max(1, total - 1)));
      } else {
        viewport.scrollTo({ left: cards[i].offsetLeft - cards[0].offsetLeft, behavior: REDUCED ? 'auto' : 'smooth' });
      }
      setCurrent(i);
    };

    prevBtn.addEventListener('click', () => goTo(current - 1));
    nextBtn.addEventListener('click', () => goTo(current + 1));
    viewport.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); goTo(current + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(current - 1); }
    });

    // Native mode: update counter from horizontal scroll position
    let ticking = false;
    viewport.addEventListener('scroll', () => {
      if (work.mode !== 'native' || ticking) return;
      ticking = true;
      requestAnimationFrame(() => { setCurrent(Math.round(viewport.scrollLeft / step())); ticking = false; });
    }, { passive: true });

    if (!hasGSAP) return;

    // Cards slide in when the section arrives
    if (!REDUCED) {
      gsap.from(cards, { opacity: 0, x: 80, duration: 1, stagger: 0.08, ease: 'expo.out', scrollTrigger: { trigger: section, start: 'top 70%', once: true } });
    }

    // Desktop pinned horizontal scroll
    const mm = gsap.matchMedia();
    mm.add(CONFIG.work.breakpoint, () => {
      work.mode = 'pinned';
      section.classList.add('is-pinned');
      viewport.scrollLeft = 0;

      const distance = () => {
        const cs = getComputedStyle(viewport);
        const inner = viewport.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        return Math.max(0, track.scrollWidth - inner);
      };

      const tween = gsap.to(track, {
        x: () => -distance(),
        ease: 'none',
        scrollTrigger: {
          trigger: $('.work__pin', section),
          start: 'top top',
          end: () => '+=' + distance(),
          pin: true,
          scrub: CONFIG.work.scrub,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => setCurrent(Math.round(self.progress * (total - 1))),
        },
      });
      work.st = tween.scrollTrigger;

      // Keyboard: tabbing into a card scrolls the page so that card is in view
      const onFocus = (e) => {
        const card = e.target.closest('.work-card');
        const i = cards.indexOf(card);
        if (i > -1 && i !== current) goTo(i);
      };
      viewport.addEventListener('focusin', onFocus);

      return () => {
        work.mode = 'native';
        work.st = null;
        section.classList.remove('is-pinned');
        viewport.removeEventListener('focusin', onFocus);
        gsap.set(track, { clearProps: 'transform' });
      };
    });
  }

  /* ------------------------------------------------------------------------
     FILTERABLE GRID: Flip-animated filter (fade + reflow)
     ------------------------------------------------------------------------ */
  function initFilter() {
    const buttons = $$('.filter');
    const items = $$('.grid-card');
    buttons.forEach((btn) => btn.addEventListener('click', () => {
      const f = btn.dataset.filter;
      buttons.forEach((b) => {
        const on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      });

      const state = hasFlip && !REDUCED ? Flip.getState(items) : null;
      items.forEach((it) => {
        it.hidden = !(f === 'all' || it.dataset.cat.split(' ').includes(f));
      });

      if (state) {
        Flip.from(state, {
          duration: CONFIG.flip.duration,
          ease: CONFIG.flip.ease,
          absolute: true,
          scale: true,
          onEnter: (els) => gsap.fromTo(els, { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: 0.5, delay: 0.15 }),
          onLeave: (els) => gsap.to(els, { opacity: 0, scale: 0.9, duration: 0.35 }),
          onComplete: () => ScrollTrigger.refresh(),
        });
      } else if (hasGSAP) {
        ScrollTrigger.refresh();
      }
    }));
  }

  /* ------------------------------------------------------------------------
     11. PROCESS: vertical progress line fills while scrolling the steps;
         each dot lights up as its step passes the 60% mark.
     ------------------------------------------------------------------------ */
  function initProcess() {
    const steps = $$('.step');
    if (REDUCED) { steps.forEach((s) => s.classList.add('is-active')); return; }
    gsap.to('.process__line-fill', {
      scaleY: 1,
      ease: 'none',
      scrollTrigger: { trigger: '.process__steps', start: 'top 60%', end: 'bottom 60%', scrub: true },
    });
    steps.forEach((step) => ScrollTrigger.create({
      trigger: step,
      start: 'top 60%',
      onEnter: () => step.classList.add('is-active'),
      onLeaveBack: () => step.classList.remove('is-active'),
    }));
    batchIn('.step', { y: 40 });
  }

  /* ------------------------------------------------------------------------
     12. COUNTERS: count up when visible (HTML holds the final value for SEO)
     ------------------------------------------------------------------------ */
  function initCounters() {
    if (REDUCED) return;
    $$('[data-count]').forEach((el) => {
      const end = Number(el.dataset.count);
      const suffix = el.dataset.suffix || '';
      const obj = { v: 0 };
      el.textContent = '0' + suffix;
      ScrollTrigger.create({
        trigger: el,
        start: 'top 90%',
        once: true,
        onEnter: () => gsap.to(obj, {
          v: end, duration: CONFIG.counter.duration, ease: CONFIG.counter.ease,
          onUpdate: () => { el.textContent = Math.round(obj.v) + suffix; },
        }),
      });
    });
  }

  /* Résumé timeline, misc. blocks: fade/slide in */
  function initMiscReveals() {
    batchIn('.timeline__item', { x: -30, y: 0 });
    batchIn('.grid-card', { y: 40 });
    batchIn([
      '.section__head .eyebrow', '.process__aside .eyebrow', '.about__content .eyebrow', '.faq__aside .eyebrow',
      '.process__note', '.about__text', '.stats', '.resume__block', '.resume__actions',
      '.faq__item', '.filters', '.work__controls', '.cta__inner > .badge', '.cta__email-row', '.cta__actions',
      '.footer__cols > *',
    ].join(', '));
  }

  /* CTA floating portraits: parallax at different speeds (data-parallax = yPercent) */
  function initParallax() {
    if (REDUCED) return;
    $$('[data-parallax]').forEach((el) => {
      gsap.fromTo(el, { yPercent: -Number(el.dataset.parallax) }, {
        yPercent: Number(el.dataset.parallax),
        ease: 'none',
        scrollTrigger: { trigger: '.cta', start: 'top bottom', end: 'bottom top', scrub: true },
      });
    });
  }

  /* ------------------------------------------------------------------------
     16. FOOTER: giant "Let's talk" rises into its mask as you reach it
     ------------------------------------------------------------------------ */
  function initFooter() {
    if (REDUCED) return;
    gsap.fromTo('.footer__big', { yPercent: 70 }, {
      yPercent: 0,
      ease: 'none',
      scrollTrigger: { trigger: '.footer__big-wrap', start: 'top bottom', end: 'bottom bottom', scrub: true },
    });
  }

  /* ------------------------------------------------------------------------
     13. FAQ accordion (height animates via CSS grid 0fr → 1fr; + rotates to ×)
     ------------------------------------------------------------------------ */
  function initFaq() {
    const items = $$('.faq__item');
    items.forEach((item) => {
      const btn = $('.faq__q', item);
      btn.addEventListener('click', () => {
        const open = btn.getAttribute('aria-expanded') !== 'true';
        items.forEach((other) => {           // one open at a time
          if (other === item) return;
          other.classList.remove('is-open');
          $('.faq__q', other).setAttribute('aria-expanded', 'false');
        });
        item.classList.toggle('is-open', open);
        btn.setAttribute('aria-expanded', String(open));
        if (hasGSAP) setTimeout(() => ScrollTrigger.refresh(), 500);
      });
    });
  }

  /* ------------------------------------------------------------------------
     14. HEADER: glass after 50px, hides on scroll down, shows on scroll up
     ------------------------------------------------------------------------ */
  let menuOpen = false;

  function initHeader() {
    const header = $('.header');
    let lastY = window.scrollY;
    let ticking = false;
    const update = () => {
      const y = window.scrollY;
      header.classList.toggle('is-scrolled', y > CONFIG.header.glassAt);
      if (!menuOpen) header.classList.toggle('is-hidden', y > lastY && y > CONFIG.header.hideAfter);
      lastY = y;
      ticking = false;
    };
    window.addEventListener('scroll', () => {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    header.addEventListener('focusin', () => header.classList.remove('is-hidden'));
    update();
  }

  /* ------------------------------------------------------------------------
     15. MOBILE MENU: full-screen overlay, links stagger in, focus trapped
     ------------------------------------------------------------------------ */
  let closeMenu = () => {};

  function initMenu() {
    const toggle = $('.menu-toggle');
    const menu = $('#mobile-menu');
    const label = $('.menu-toggle__label');
    const links = $$('.mobile-menu__link', menu);
    if (!toggle || !menu) return;

    const onKey = (e) => {
      if (e.key === 'Escape') { closeMenu(true); return; }
      if (e.key !== 'Tab') return;
      const focusables = [toggle, ...links];
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };

    const open = () => {
      menuOpen = true;
      menu.classList.add('is-open');
      menu.setAttribute('aria-hidden', 'false');
      toggle.setAttribute('aria-expanded', 'true');
      label.textContent = 'Close';
      $('.header').classList.remove('is-hidden');
      if (lenis) lenis.stop();
      document.body.style.overflow = 'hidden';
      if (hasGSAP && !REDUCED) {
        gsap.fromTo(links, { opacity: 0, y: 50 }, { opacity: 1, y: 0, duration: 0.8, stagger: 0.07, ease: 'expo.out', delay: 0.1 });
      }
      document.addEventListener('keydown', onKey);
      setTimeout(() => links[0] && links[0].focus(), 50);
    };

    closeMenu = (returnFocus) => {
      if (!menuOpen) return;
      menuOpen = false;
      menu.classList.remove('is-open');
      menu.setAttribute('aria-hidden', 'true');
      toggle.setAttribute('aria-expanded', 'false');
      label.textContent = 'Menu';
      if (lenis) lenis.start();
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
      if (returnFocus) toggle.focus();
    };

    toggle.addEventListener('click', () => (menuOpen ? closeMenu(true) : open()));
    window.addEventListener('resize', debounce(() => { if (window.innerWidth > 860) closeMenu(false); }, 150));
  }

  /* ------------------------------------------------------------------------
     Copy email to clipboard + "Copied!" toast
     ------------------------------------------------------------------------ */
  function initCopy() {
    const toast = $('.toast');
    let timer;
    const showToast = (msg) => {
      toast.textContent = msg;
      toast.classList.add('is-visible');
      clearTimeout(timer);
      timer = setTimeout(() => toast.classList.remove('is-visible'), CONFIG.toastMs);
    };
    const copy = async (text) => {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (e) {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;opacity:0;';
        document.body.appendChild(ta);
        ta.select();
        let ok = false;
        try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
        ta.remove();
        return ok;
      }
    };
    $$('[data-copy]').forEach((btn) => btn.addEventListener('click', async () => {
      const ok = await copy(btn.dataset.copy);
      showToast(ok ? 'Copied!' : 'Press Ctrl+C to copy');
    }));
  }

  function initYear() {
    $$('.year').forEach((el) => { el.textContent = new Date().getFullYear(); });
  }

  /* ------------------------------------------------------------------------
     BOOT
     ------------------------------------------------------------------------ */
  function fontsReady() {
    const ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    return Promise.race([ready, new Promise((r) => setTimeout(r, CONFIG.fontsTimeout))]);
  }

  async function boot() {
    // Works with or without GSAP
    initImages();
    initAnchors();
    initMenu();
    initFaq();
    initCopy();
    initHeader();
    initFilter();
    initYear();

    if (!hasGSAP) { initWork(); return; }

    initLenis();
    runPreloader().then(heroIntro);
    initCursor();
    initMagnetic();

    await fontsReady();

    // Pin first so every trigger below it measures with the pin spacer in place
    initWork();
    initSplitReveals();
    initImageReveals();
    initServices();
    initProcess();
    initCounters();
    initMiscReveals();
    initParallax();
    initFooter();

    ScrollTrigger.sort();
    ScrollTrigger.refresh();
    window.addEventListener('load', () => ScrollTrigger.refresh());
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
