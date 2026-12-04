(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ----------------------------------------------------------
     Easter egg do selo da home (3 cliques seguidos)
     Funciona também em prefers-reduced-motion como troca simples.
     ---------------------------------------------------------- */
  const SEAL_QUOTES = [
    'Negócio bom merece ser escolhido.',
    'Ninguém escolhe o que não entendeu.',
    'A conversa é curta. O que ela muda, não.',
  ];
  const setupSealEasterEgg = (onSpin) => {
    const seal = $('.home__seal');
    const bubble = $('.seal__bubble');
    if (!seal || !bubble) return;
    let clicks = 0;
    let navTimer = null;
    let resetTimer = null;
    let hideTimer = null;
    let lastQuote = '';

    const showBubble = () => {
      const pool = SEAL_QUOTES.filter((q) => q !== lastQuote);
      const quote = pool[Math.floor(Math.random() * pool.length)] || SEAL_QUOTES[0];
      lastQuote = quote;
      bubble.textContent = quote;
      bubble.hidden = false;
      clearTimeout(hideTimer);
      if (window.gsap && !reduced) {
        window.gsap.fromTo(bubble,
          { opacity: 0, y: 8, scale: 0.94 },
          { opacity: 1, y: 0, scale: 1, duration: 0.3, ease: 'back.out(1.8)', overwrite: 'auto' }
        );
      } else {
        bubble.style.opacity = '1';
      }
      hideTimer = setTimeout(() => {
        if (window.gsap && !reduced) {
          window.gsap.to(bubble, {
            opacity: 0,
            y: -4,
            duration: 0.25,
            ease: 'power2.in',
            onComplete: () => { bubble.hidden = true; },
          });
        } else {
          bubble.hidden = true;
        }
      }, 4000);
    };

    seal.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      clicks += 1;
      clearTimeout(navTimer);
      clearTimeout(resetTimer);
      if (clicks >= 3) {
        clicks = 0;
        if (onSpin) onSpin();
        showBubble();
        return;
      }
      navTimer = setTimeout(() => {
        clicks = 0;
        location.href = seal.href;
      }, 320);
      resetTimer = setTimeout(() => { clicks = 0; }, 520);
    });
  };

  if (reduced) {
    setupSealEasterEgg(null);
    return;
  }

  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  const SplitText = window.SplitText;
  if (!gsap || !ScrollTrigger) {
    setupSealEasterEgg(null);
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  if (SplitText) gsap.registerPlugin(SplitText);

  const root = document.documentElement;
  root.classList.add('has-motion');
  window.__wbMotion = { lenis: false, activeStep: 0 };

  const isDesktop = matchMedia('(min-width: 900px)').matches;
  const isMobileW = !isDesktop;
  const isTouch = matchMedia('(pointer: coarse)').matches;
  const hasMouse = matchMedia('(any-pointer: fine)').matches || !isTouch;
  const useDesktopFX = isDesktop && hasMouse;

  /* ----------------------------------------------------------
     1. Rolagem suave (Lenis só no desktop com mouse)
     ---------------------------------------------------------- */
  let lenis = null;
  let scrollVel = 0;

  const initLenis = () => {
    if (!window.Lenis || lenis) return;
    lenis = new window.Lenis({
      lerp: 0.1,
      smoothWheel: true,
    });
    window.__wbMotion.lenis = true;
    window.__wbScrollTop = () => lenis.scrollTo(0);
    lenis.on('scroll', (e) => {
      ScrollTrigger.update();
      scrollVel = Math.max(scrollVel, Math.min(Math.abs(e.velocity || 0) * 1.4, 3));
    });
    gsap.ticker.add((time) => {
      lenis.raf(time * 1000);
    });
    gsap.ticker.lagSmoothing(0);

    addEventListener('wb:menu', (e) => {
      if (e.detail && e.detail.open) lenis.stop();
      else lenis.start();
    });

    $$('a[href^="#"]').forEach((a) => {
      a.addEventListener('click', (e) => {
        const id = a.getAttribute('href');
        if (!id || id === '#') return;
        const target = $(id);
        if (!target) return;
        e.preventDefault();
        lenis.scrollTo(target);
      });
    });
  };

  if (useDesktopFX) {
    if (window.Lenis) {
      initLenis();
    } else {
      const s = document.createElement('script');
      s.src = '/assets/js/vendor/lenis.min.js';
      s.async = true;
      s.onload = initLenis;
      document.head.appendChild(s);
    }
  }

  let lastNativeY = scrollY;
  addEventListener('wheel', (e) => {
    scrollVel = Math.max(scrollVel, Math.min(Math.abs(e.deltaY) / 90, 3));
  }, { passive: true });
  addEventListener('scroll', () => {
    const dy = Math.abs(scrollY - lastNativeY);
    lastNativeY = scrollY;
    if (!lenis) scrollVel = Math.max(scrollVel, Math.min(dy / 16, 3));
  }, { passive: true });
  let hoveredMarquee = false;
  let marqueeTween = null;
  let sealTween = null;

  gsap.ticker.add(() => {
    scrollVel *= 0.92;
    if (scrollVel < 0.01) scrollVel = 0;
    if (marqueeTween) {
      const targetM = hoveredMarquee ? 0.35 : 1 + Math.min(scrollVel, 2.2) * 0.7;
      marqueeTween.timeScale(marqueeTween.timeScale() + (targetM - marqueeTween.timeScale()) * 0.12);
    }
    if (sealTween) {
      const targetS = 1 + Math.min(scrollVel, 3) * 1.1;
      sealTween.timeScale(sealTween.timeScale() + (targetS - sealTween.timeScale()) * 0.12);
    }
  });

  addEventListener('wb:layout', () => {
    setTimeout(() => ScrollTrigger.refresh(), 650);
  });

  /* ----------------------------------------------------------
     4. Faixa corrida na home (.home__meta): frases em loop
     ---------------------------------------------------------- */
  const metaEl = $('.home__meta');
  if (metaEl) {
    const raw = (metaEl.textContent || '').trim() || 'Negócio bom merece ser escolhido.';
    // Com data-thumbs, miniaturas pontilhadas entram entre as frases no lugar do "·"
    const thumbs = (metaEl.dataset.thumbs || '').split(',').map((t) => t.trim()).filter(Boolean);
    const sepFor = (i) => (thumbs.length
      ? `<img class="marquee__thumb" src="${thumbs[i % thumbs.length]}" alt="" aria-hidden="true" width="120" height="90" decoding="async" loading="lazy">`
      : '<span class="marquee__sep" aria-hidden="true">·</span>');
    // data-phrases: várias frases separadas por "|", uma em cada trecho da faixa
    const phrases = (metaEl.dataset.phrases || '').split('|').map((t) => t.trim()).filter(Boolean);
    const phraseGroup = [0, 1, 2, 3].map((i) => `${phrases.length ? phrases[i % phrases.length] : raw}${sepFor(i)}`).join('');
    const groupMarkup = (ariaHidden) => {
      const hiddenAttr = ariaHidden ? ' aria-hidden="true"' : '';
      return `<div class="marquee__group"${hiddenAttr}><span class="marquee__item">${phraseGroup}</span></div>`;
    };
    metaEl.classList.add('is-marquee');
    metaEl.innerHTML = `<div class="marquee__track">${groupMarkup(false)}${groupMarkup(true)}</div>`;
    const track = $('.marquee__track', metaEl);
    marqueeTween = gsap.to(track, {
      xPercent: -50,
      duration: 42,
      ease: 'none',
      repeat: -1,
    });
    metaEl.addEventListener('mouseenter', () => { hoveredMarquee = true; });
    metaEl.addEventListener('mouseleave', () => { hoveredMarquee = false; });
  }

  /* ----------------------------------------------------------
     11. Selo da home girando + aceleração com scroll + easter egg
     ---------------------------------------------------------- */
  const sealSpin = $('.seal__spin');
  if (sealSpin) {
    sealTween = gsap.to(sealSpin, {
      rotation: 360,
      duration: 26,
      ease: 'none',
      repeat: -1,
      svgOrigin: '70 70',
    });
  }
  setupSealEasterEgg(() => {
    if (!sealSpin) return;
    if (sealTween) sealTween.pause();
    const currentRot = Number(gsap.getProperty(sealSpin, 'rotation')) || 0;
    gsap.to(sealSpin, {
      rotation: currentRot + 360,
      duration: 0.65,
      ease: 'power2.inOut',
      svgOrigin: '70 70',
      onComplete: () => {
        if (sealTween) {
          gsap.set(sealSpin, { rotation: (currentRot + 360) % 360, svgOrigin: '70 70' });
          sealTween.invalidate().restart();
        }
      },
    });
  });

  /* ----------------------------------------------------------
     5. Fotos do Wesley: clip-path reveal + scale + parallax
     ---------------------------------------------------------- */
  $$('.home__media, .about__media').forEach((box) => {
    const img = $$('img', box);
    if (!img.length) return;
    const isHome = box.classList.contains('home__media');
    const dither = $('.home__dither', box);
    const tl = gsap.timeline(isHome ? { delay: 0.05 } : {
      scrollTrigger: { trigger: box, start: 'top 88%', once: true },
    });
    tl.fromTo(box,
      { clipPath: 'inset(100% 0% 0% 0%)' },
      { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.2, ease: 'expo.out', clearProps: 'clipPath' },
      0
    ).fromTo(img,
      { scale: 1.08 },
      { scale: 1, duration: 1.2, ease: 'expo.out' },
      0
    );
    // Home (desktop, mouse): o pontilhado aparece só num círculo em volta do cursor
    if (dither && useDesktopFX) {
      const lens = { r: 0 };
      const setLens = () => dither.style.setProperty('--lens', `${lens.r.toFixed(1)}px`);
      const moveLens = (e) => {
        const r = dither.getBoundingClientRect();
        if (!r.width) return;
        dither.style.setProperty('--lx', `${((e.clientX - r.left) / r.width) * dither.offsetWidth}px`);
        dither.style.setProperty('--ly', `${((e.clientY - r.top) / r.height) * dither.offsetHeight}px`);
      };
      box.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'mouse') return;
        moveLens(e);
        gsap.to(lens, { r: 110, duration: 0.45, ease: 'back.out(1.6)', overwrite: true, onUpdate: setLens });
      });
      box.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') moveLens(e); });
      box.addEventListener('pointerleave', () => {
        gsap.to(lens, { r: 0, duration: 0.3, ease: 'power2.in', overwrite: true, onUpdate: setLens });
      });
    }

    const amp = isDesktop ? 4 : 2;
    gsap.fromTo(img,
      { yPercent: -amp },
      {
        yPercent: amp,
        ease: 'none',
        scrollTrigger: {
          trigger: box,
          start: 'top bottom',
          end: 'bottom top',
          scrub: true,
        },
      }
    );
  });

  /* ----------------------------------------------------------
     6 & 7. Fios, listas e linha do processo (yield para manter TBT baixo)
     ---------------------------------------------------------- */
  setTimeout(() => {
    const addRuleDraw = (el, edge, opts = {}) => {
      el.classList.add('has-rule-draw', `has-rule-draw--${edge}`);
      const bar = document.createElement('span');
      bar.className = `wb-rule wb-rule--${edge}`;
      bar.setAttribute('aria-hidden', 'true');
      el.append(bar);
      gsap.fromTo(bar,
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: 0.85,
          ease: 'expo.out',
          delay: opts.delay || 0,
          scrollTrigger: opts.immediate ? undefined : { trigger: el, start: 'top 92%', once: true },
        }
      );
    };

    $$('.home__meta').forEach((el) => addRuleDraw(el, 'top', { immediate: true, delay: 0.3 }));
    $$('.about__col, .rows, .method, .hyp-grid, .works__list').forEach((el) => addRuleDraw(el, 'top'));
    $$('.extras__head, .filters__tabs, .hyp-grid, .row, .work').forEach((el) => addRuleDraw(el, 'bottom'));

    // Celular: hipóteses empilham com a rolagem (cartas presas com sticky no CSS)
    const hyps = isMobileW ? $$('.hyp-grid .hyp') : [];
    hyps.forEach((card, i) => {
      const next = hyps[i + 1];
      if (!next) return;
      const stickTop = parseFloat(getComputedStyle(next).top) || 80;
      // começa do brilho normal: sem o fromTo, o GSAP lê "none" como brilho 0 e a carta fica preta
      gsap.fromTo(card, { scale: 1, filter: 'brightness(1)' }, {
        scale: 0.94,
        filter: 'brightness(0.96)',
        ease: 'none',
        scrollTrigger: {
          trigger: next,
          start: 'top bottom',
          end: `top ${stickTop}px`,
          scrub: true,
        },
      });
    });

    [
      '.extras__grid .extra',
      ...(isMobileW ? [] : ['.hyp-grid .hyp']),
      '.rows .row',
      '.works__list .work',
    ].forEach((sel) => {
      const items = $$(sel);
      if (!items.length) return;
      const parent = items[0].parentElement;
      gsap.fromTo(items,
        { y: 24, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.65,
          stagger: 0.1,
          ease: 'expo.out',
          clearProps: 'transform,opacity',
          scrollTrigger: { trigger: parent, start: 'top 88%', once: true },
        }
      );
    });

    const worksList = $('.works__list');
    if (worksList) {
      const rail = document.createElement('div');
      rail.className = 'works__rail';
      rail.setAttribute('aria-hidden', 'true');
      rail.innerHTML = '<div class="works__rail-fill"></div>';
      worksList.prepend(rail);
      const fill = $('.works__rail-fill', rail);
      gsap.to(fill, {
        scaleY: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: worksList,
          start: 'top 65%',
          end: 'bottom 55%',
          scrub: true,
        },
      });

      const works = $$('.work', worksList);
      const setActiveWork = (idx) => {
        window.__wbMotion.activeStep = idx + 1;
        works.forEach((w, i) => w.classList.toggle('is-active', i === idx));
      };
      if (works.length) setActiveWork(0);
      works.forEach((w, i) => {
        ScrollTrigger.create({
          trigger: w,
          start: 'top 55%',
          end: 'bottom 55%',
          onEnter: () => setActiveWork(i),
          onEnterBack: () => setActiveWork(i),
        });
      });
    }
    ScrollTrigger.refresh();
  }, 0);

  /* ----------------------------------------------------------
     2 & 3. Títulos (SplitText linhas + <em>) e frases de efeito
     ---------------------------------------------------------- */
  const animateHeading = (el) => {
    if (el.dataset.wbSplit) return;
    el.dataset.wbSplit = '1';
    if (el.classList.contains('lab')) {
      gsap.fromTo(el,
        { yPercent: 80, opacity: 0 },
        {
          yPercent: 0,
          opacity: 1,
          duration: 0.6,
          ease: 'expo.out',
          clearProps: 'transform,opacity',
        }
      );
      return;
    }

    const split = SplitText.create(el, {
      type: 'lines',
      mask: 'lines',
      deepSlice: true,
    });
    split.lines.forEach((line) => {
      if (line.parentElement) line.parentElement.classList.add('wb-line-mask');
    });

    const em = $('em', el);
    const tl = gsap.timeline();
    tl.from(split.lines, {
      yPercent: 110,
      duration: 0.6,
      stagger: 0.06,
      ease: 'expo.out',
      clearProps: 'transform',
    }, 0);

    if (em) {
      const emAt = Math.max(0, (split.lines.length - 1) * 0.06) + 0.1;
      tl.fromTo(em,
        { x: -14, opacity: 0 },
        { x: 0, opacity: 1, duration: 0.55, ease: 'expo.out', clearProps: 'transform,opacity' },
        emAt
      );
    }

    if (el.classList.contains('home__title')) {
      tl.call(() => el.classList.add('is-marked'), null, '+=0.05');
      tl.call(() => window.dispatchEvent(new Event('wb:title-done')), null, '+=0.7');
    }
  };

  const setupTextMotion = () => {
    if (!SplitText) {
      const t = $('.home__title');
      if (t) t.classList.add('is-marked');
      return;
    }

    $$('h1, h2').forEach((el) => {
      if (el.classList.contains('thanks__word') || el.classList.contains('thanks__title')) return;
      if (el.classList.contains('home__title') || el.getBoundingClientRect().top < innerHeight * 0.92) {
        animateHeading(el);
      } else {
        ScrollTrigger.create({
          trigger: el,
          start: 'top 90%',
          once: true,
          onEnter: () => animateHeading(el),
        });
      }
    });

    $$('.statement p:not(.v2-manifesto__sign), .next-lead').forEach((el) => {
      const split = SplitText.create(el, {
        type: 'words',
        deepSlice: true,
      });
      gsap.set(split.words, { opacity: 0.4 });
      gsap.to(split.words, {
        opacity: 1,
        stagger: 0.08,
        ease: 'none',
        scrollTrigger: {
          trigger: el,
          start: 'top 88%',
          end: 'center center',
          scrub: true,
        },
      });
    });

    ScrollTrigger.refresh();
  };

  const fontReady = document.fonts && document.fonts.ready
    ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))])
    : Promise.resolve();
  fontReady.catch(() => {}).then(() => {
    setupTextMotion();
    root.classList.add('is-loaded');
  });

  /* ----------------------------------------------------------
     1 & 2. Obrigado: carimbo "Pronto." + check desenhado ao copiar
     ---------------------------------------------------------- */
  const stampEl = $('[data-stamp]');
  if (stampEl) {
    gsap.fromTo(stampEl,
      { scale: 1.6, opacity: 0, rotation: -8 },
      { scale: 1, opacity: 1, rotation: -3, duration: 0.35, ease: 'back.out(2)', delay: 0.12 }
    );
  }

  addEventListener('wb:copied', (e) => {
    const btn = e.detail && e.detail.button;
    const check = btn ? $('.ico-check', btn) : null;
    if (!check) return;
    gsap.fromTo(check,
      { strokeDashoffset: 1 },
      { strokeDashoffset: 0, duration: 0.4, ease: 'power2.out', overwrite: 'auto' }
    );
  });

  /* ----------------------------------------------------------
     3. Página 404: número "404" que foge do cursor e do toque
     ---------------------------------------------------------- */
  const fleeEl = $('[data-flee]');
  if (fleeEl) {
    let returnTimer = null;
    let isFleeing = false;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

    const getEscapeTarget = (px, py) => {
      const curX = Number(gsap.getProperty(fleeEl, 'x')) || 0;
      const curY = Number(gsap.getProperty(fleeEl, 'y')) || 0;
      const rect = fleeEl.getBoundingClientRect();
      const baseLeft = rect.left - curX;
      const baseRight = rect.right - curX;
      const baseTop = rect.top - curY;
      const baseBottom = rect.bottom - curY;
      const cx = (baseLeft + baseRight) / 2;
      const cy = (baseTop + baseBottom) / 2;

      let dx = cx - px;
      let dy = cy - py;
      let len = Math.hypot(dx, dy);
      if (len < 1) {
        dx = px <= cx ? 1 : -1;
        dy = -0.35;
        len = Math.hypot(dx, dy);
      }
      const dist = Math.min(innerWidth * 0.3, Math.max(120, Math.min(innerWidth * 0.22, 220)));
      const minX = Math.max(-innerWidth * 0.3, 20 - baseLeft);
      const maxX = Math.min(innerWidth * 0.3, innerWidth - 20 - baseRight);
      const minY = Math.max(-Math.min(innerHeight * 0.12, 84), 84 - baseTop);
      const maxY = Math.min(Math.min(innerHeight * 0.08, 48), innerHeight - 160 - baseBottom);

      const tx = clamp((dx / len) * dist, Math.min(0, minX), Math.max(0, maxX));
      const ty = clamp((dy / len) * dist * 0.45, Math.min(0, minY), Math.max(0, maxY));
      return { tx, ty };
    };

    const distToBaseBox = (px, py) => {
      const curX = Number(gsap.getProperty(fleeEl, 'x')) || 0;
      const curY = Number(gsap.getProperty(fleeEl, 'y')) || 0;
      const rect = fleeEl.getBoundingClientRect();
      const left = rect.left - curX;
      const right = rect.right - curX;
      const top = rect.top - curY;
      const bottom = rect.bottom - curY;
      const nx = Math.max(left, Math.min(px, right));
      const ny = Math.max(top, Math.min(py, bottom));
      return Math.hypot(px - nx, py - ny);
    };

    if (useDesktopFX) {
      addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const dBase = distToBaseBox(e.clientX, e.clientY);
        if (dBase < 120) {
          isFleeing = true;
          const { tx, ty } = getEscapeTarget(e.clientX, e.clientY);
          gsap.to(fleeEl, { x: tx, y: ty, duration: 0.42, ease: 'power3.out', overwrite: 'auto' });
        } else if (isFleeing) {
          isFleeing = false;
          gsap.to(fleeEl, { x: 0, y: 0, duration: 1.15, ease: 'power2.out', overwrite: 'auto' });
        }
      }, { passive: true });
      document.addEventListener('pointerleave', () => {
        if (!isFleeing) return;
        isFleeing = false;
        gsap.to(fleeEl, { x: 0, y: 0, duration: 1.15, ease: 'power2.out', overwrite: 'auto' });
      });
    }

    addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      if (e.target && e.target.closest && e.target.closest('a, button')) return;
      const rect = fleeEl.getBoundingClientRect();
      const nx = Math.max(rect.left, Math.min(e.clientX, rect.right));
      const ny = Math.max(rect.top, Math.min(e.clientY, rect.bottom));
      if (Math.hypot(e.clientX - nx, e.clientY - ny) > 140) return;
      const { tx, ty } = getEscapeTarget(e.clientX, e.clientY);
      clearTimeout(returnTimer);
      gsap.to(fleeEl, { x: tx, y: ty, duration: 0.38, ease: 'power3.out', overwrite: 'auto' });
      returnTimer = setTimeout(() => {
        gsap.to(fleeEl, { x: 0, y: 0, duration: 0.9, ease: 'power2.out', overwrite: 'auto' });
      }, 1000);
    }, { passive: true });
  }

  /* ----------------------------------------------------------
     6. Menu mobile: folha virando da esquerda + stagger 0.06s
     ---------------------------------------------------------- */
  const menuEl = $('#menu');
  if (menuEl) {
    const menuLinks = $$('nav a', menuEl);
    gsap.set(menuEl, { transformPerspective: 1400, transformOrigin: 'left center', rotateY: -90, visibility: 'hidden' });
    addEventListener('wb:menu', (e) => {
      const open = !!(e.detail && e.detail.open);
      gsap.killTweensOf([menuEl, ...menuLinks]);
      if (open) {
        gsap.set(menuEl, { visibility: 'visible', transformPerspective: 1400, transformOrigin: 'left center' });
        const tl = gsap.timeline();
        tl.to(menuEl, { rotateY: 0, duration: 0.5, ease: 'power3.out' }, 0)
          .fromTo(menuLinks,
            { x: -18, opacity: 0 },
            { x: 0, opacity: 1, duration: 0.36, stagger: 0.06, ease: 'power2.out', clearProps: 'transform,opacity' },
            0.14
          );
      } else {
        gsap.set(menuEl, { visibility: 'visible', transformPerspective: 1400, transformOrigin: 'left center' });
        const tl = gsap.timeline({
          onComplete: () => {
            if (!root.classList.contains('menu-open')) {
              gsap.set(menuEl, { visibility: 'hidden' });
            }
          },
        });
        tl.to(menuLinks, { x: -14, opacity: 0, duration: 0.18, stagger: { each: 0.04, from: 'end' }, ease: 'power2.in' }, 0)
          .to(menuEl, { rotateY: -90, duration: 0.42, ease: 'power2.in' }, 0.06);
      }
    });
  }

  /* ----------------------------------------------------------
     8. Acordeões: ícone elástico + texto com fade 0.1s depois
     ---------------------------------------------------------- */
  addEventListener('wb:accordion', (e) => {
    const detail = e.detail || {};
    const item = detail.item;
    if (!item) return;
    const content = $('.row__c, .work__c', item);
    const arrow = $('.work__head .ico', item);
    const box = $(':scope > .row__body', item);
    const inner = box ? $('.row__in', box) : null;
    if (detail.open) {
      if (arrow) {
        gsap.fromTo(arrow, { rotation: 0 }, { rotation: 90, duration: 0.6, ease: 'elastic.out(1, 0.5)', overwrite: 'auto' });
      }
      if (isMobileW && box && inner) {
        // Celular: a caixa passa um pouco da altura e assenta; linhas entram uma a uma
        const h = inner.scrollHeight;
        gsap.killTweensOf(inner);
        gsap.fromTo(inner, { height: 0 }, {
          height: h,
          duration: 0.5,
          ease: 'back.out(1.2)',
          clearProps: 'height',
          onComplete: () => window.dispatchEvent(new Event('wb:layout')),
        });
        const textEls = content ? $$('p, li', content) : [];
        if (SplitText && textEls.length) {
          const split = SplitText.create(textEls, { type: 'lines' });
          gsap.fromTo(split.lines,
            { y: 8, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.35, stagger: 0.05, delay: 0.08, ease: 'power2.out', onComplete: () => split.revert() }
          );
        } else if (content) {
          gsap.fromTo(content, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.35, delay: 0.08, clearProps: 'transform' });
        }
      } else if (content) {
        gsap.fromTo(content,
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 0.38, delay: 0.1, ease: 'power2.out', clearProps: 'transform' }
        );
      }
    } else {
      if (arrow) {
        gsap.to(arrow, { rotation: 0, duration: 0.45, ease: 'elastic.out(1, 0.6)', overwrite: 'auto' });
      }
      if (isMobileW && box && inner) {
        // Mantém a caixa aberta enquanto a altura recolhe
        gsap.killTweensOf(inner);
        box.style.gridTemplateRows = '1fr';
        box.style.visibility = 'visible';
        gsap.fromTo(inner, { height: inner.offsetHeight }, {
          height: 0,
          duration: 0.3,
          ease: 'power2.in',
          onComplete: () => {
            box.style.gridTemplateRows = '';
            box.style.visibility = '';
            gsap.set(inner, { clearProps: 'height' });
            window.dispatchEvent(new Event('wb:layout'));
          },
        });
      } else if (content) {
        gsap.to(content, { opacity: 0, duration: 0.16, ease: 'power1.out', overwrite: 'auto' });
      }
    }
  });

  /* ----------------------------------------------------------
     Celular: inclinação do aparelho dá profundidade à foto e ao 404.
     Só onde o sensor vem liberado sem pedido (Android). No iPhone,
     que exige permissão, não faz nada.
     ---------------------------------------------------------- */
  const DOE = window.DeviceOrientationEvent;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const startTilt = () => {
    const tiltImgs = $$('.home__media img, .about__media img');
    const tilt404 = $('[data-flee]');
    if (tiltImgs.length || tilt404) {
      const movers = tiltImgs.map((img) => ({
        x: gsap.quickTo(img, 'x', { duration: 0.6, ease: 'power3.out' }),
        y: gsap.quickTo(img, 'y', { duration: 0.6, ease: 'power3.out' }),
        img,
        primed: false,
      }));
      const rot404 = tilt404 ? {
        x: gsap.quickTo(tilt404, 'rotationX', { duration: 0.6, ease: 'power3.out' }),
        y: gsap.quickTo(tilt404, 'rotationY', { duration: 0.6, ease: 'power3.out' }),
      } : null;
      if (tilt404) gsap.set(tilt404, { transformPerspective: 700 });
      const clampUnit = (v) => Math.max(-1, Math.min(1, v));
      let baseBeta = null;
      addEventListener('deviceorientation', (e) => {
        if (e.gamma === null || e.beta === null) return;
        if (baseBeta === null) baseBeta = e.beta;
        const nx = clampUnit(e.gamma / 25);
        const ny = clampUnit((e.beta - baseBeta) / 25);
        movers.forEach((m) => {
          if (!m.primed) {
            // Leve folga para a foto não mostrar a borda ao se deslocar
            m.primed = true;
            gsap.to(m.img, { scale: 1.03, duration: 0.6, ease: 'power2.out' });
          }
          m.x(nx * 6);
          m.y(ny * 6);
        });
        if (rot404) {
          rot404.y(nx * 12);
          rot404.x(-ny * 10);
        }
      }, { passive: true });
    }
  };
  if (isMobileW && isTouch && DOE && !isIOS) {
    if (typeof DOE.requestPermission === 'function') {
      // Chrome concede na hora, sem aviso; se recusar, não faz nada
      DOE.requestPermission().then((s) => { if (s === 'granted') startTilt(); }).catch(() => {});
    } else {
      startTilt();
    }
  }

  /* ----------------------------------------------------------
     Home (desktop, mouse): palavras do h1 se inclinam ao passar o
     mouse; "suficiente" refaz o traço.
     ---------------------------------------------------------- */
  const homeTitle = $('.home__title');
  if (homeTitle && useDesktopFX) {
    const wrapWords = () => {
      if (homeTitle.dataset.wbWords) return;
      homeTitle.dataset.wbWords = '1';
      const walker = document.createTreeWalker(homeTitle, NodeFilter.SHOW_TEXT);
      const nodes = [];
      while (walker.nextNode()) {
        const n = walker.currentNode;
        if (n.parentElement && n.parentElement.closest('em')) continue;
        if (n.textContent.trim()) nodes.push(n);
      }
      nodes.forEach((n) => {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(part); return; }
          const s = document.createElement('span');
          s.className = 'hw-word';
          s.textContent = part;
          frag.append(s);
        });
        n.replaceWith(frag);
      });
    };
    // Espera a entrada do título terminar para não brigar com a máscara das linhas
    addEventListener('wb:title-done', wrapWords, { once: true });
    if (!SplitText) wrapWords();
    const em = $('em', homeTitle);
    if (em) {
      em.addEventListener('mouseenter', () => {
        if (!homeTitle.classList.contains('is-marked')) return;
        homeTitle.classList.remove('is-marked');
        void em.offsetWidth;
        homeTitle.classList.add('is-marked');
      });
    }
  }
  if (useDesktopFX) {
    const cur = document.createElement('div');
    cur.className = 'cursor';
    cur.setAttribute('aria-hidden', 'true');
    cur.innerHTML = '<div class="cursor__dot"><span class="cursor__label"></span></div>';
    document.body.append(cur);
    root.classList.add('has-cursor');
    const labelEl = $('.cursor__label', cur);

    const setX = gsap.quickTo(cur, 'x', { duration: 0.22, ease: 'power3.out' });
    const setY = gsap.quickTo(cur, 'y', { duration: 0.22, ease: 'power3.out' });
    setX(innerWidth / 2);
    setY(innerHeight / 2);

    const getCursorLabel = (t) => {
      const acc = t.closest('.row__head, .work__head');
      if (acc) return acc.getAttribute('aria-expanded') === 'true' ? 'fechar' : 'abrir';
      if (t.closest('.filter-tab')) return 'ver';
      if (t.closest('.home__seal')) return 'ver';
      const a = t.closest('a');
      if (a) {
        const href = a.getAttribute('href') || '';
        if (href.includes('wa.me')) return 'chama';
        if (href.startsWith('mailto:')) return 'escrever';
        if (href.includes('instagram.com')) return 'abrir';
        if (href.includes('conversar')) return 'conversar';
        if (a.getAttribute('target') === '_blank') return 'abrir';
        return 'ver';
      }
      const btn = t.closest('button, [role="button"], .step-btn, .form__next, .form__prev, .form__submit, .thanks__action');
      if (btn) {
        if (btn.classList.contains('form__submit')) return 'enviar';
        if (btn.classList.contains('form__next')) return 'avançar';
        if (btn.classList.contains('form__prev')) return 'voltar';
        return 'ver';
      }
      return '';
    };

    let hoverTarget = null;
    const syncCursorState = (t) => {
      if (!t || !t.closest) return;
      const inField = t.closest('input, textarea, select');
      const isTextField = !!inField && !inField.matches('[type="radio"], [type="checkbox"]');
      const isDarkBg = !!(
        t.closest('.band--dark, .page-conversar, .page-obrigado, .foot, .nav__item[aria-current="page"]')
        && !t.closest('.filter-tab[aria-selected="true"], .page-conversar .nav__cta, .page-obrigado .nav__cta, .form__submit, .compare__handle')
      ) || !!t.closest('.home__cta--accent, .next[href*="conversar"], .nav__cta:not(.page-conversar .nav__cta):not(.page-obrigado .nav__cta)');
      const lbl = isTextField ? '' : getCursorLabel(t);
      hoverTarget = lbl ? t : null;
      cur.classList.toggle('is-text', isTextField);
      cur.classList.toggle('is-dark', isDarkBg);
      cur.classList.toggle('is-expanded', !!lbl);
      labelEl.textContent = lbl;
    };

    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      cur.classList.add('is-on');
      setX(e.clientX);
      setY(e.clientY);
      syncCursorState(e.target);
    }, { passive: true });
    document.addEventListener('pointerleave', () => cur.classList.remove('is-on'));
    addEventListener('blur', () => cur.classList.remove('is-on'));
    addEventListener('pointerdown', () => cur.classList.add('is-down'));
    addEventListener('pointerup', () => {
      cur.classList.remove('is-down');
      requestAnimationFrame(() => { if (hoverTarget) syncCursorState(hoverTarget); });
    });

    const clamp = (v, lim) => Math.max(-lim, Math.min(lim, v));
    $$('.nav__cta, .home__cta--accent, a.next[href*="conversar"], .form__submit').forEach((el) => {
      el.setAttribute('data-mag', '');
      const mxTo = gsap.quickTo(el, 'x', { duration: 0.45, ease: 'power3.out' });
      const myTo = gsap.quickTo(el, 'y', { duration: 0.45, ease: 'power3.out' });
      el.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const r = el.getBoundingClientRect();
        mxTo(clamp((e.clientX - (r.left + r.width / 2)) * 0.25, 10));
        myTo(clamp((e.clientY - (r.top + r.height / 2)) * 0.3, 10));
      });
      el.addEventListener('pointerleave', () => {
        gsap.to(el, { x: 0, y: 0, duration: 0.75, ease: 'elastic.out(1, 0.45)', overwrite: 'auto' });
      });
    });
  }
})();
