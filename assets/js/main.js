(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const trackWhatsApp = (url, text) => {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: 'clique_whatsapp',
      page_path: location.pathname,
      link_text: (text || '').replace(/\(abre em nova aba\)/gi, '').replace(/\s+/g, ' ').trim(),
      link_url: url || '',
    });
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href*="wa.me/"]');
    if (!a) return;
    trackWhatsApp(a.getAttribute('href'), a.textContent);
  });
  const local = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* sem storage */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* sem storage */ } },
  };

  /* ----------------------------------------------------------
     Frase da faixa na home (rotaciona sem repetir em visitas seguidas)
     ---------------------------------------------------------- */
  // as frases vêm do data-phrases da faixa (as mesmas que passam com animação)
  const metaSig = $('.home__meta-sig');
  const HOME_PHRASES = ((metaSig && metaSig.parentElement.dataset.phrases) || '').split('|').map((t) => t.trim()).filter(Boolean);
  if (metaSig && HOME_PHRASES.length) {
    const PHRASE_KEY = 'wb-home-phrase';
    const last = local.get(PHRASE_KEY);
    const pool = HOME_PHRASES.filter((p) => p !== last);
    const chosen = pool[Math.floor(Math.random() * pool.length)] || HOME_PHRASES[0];
    local.set(PHRASE_KEY, chosen);
    metaSig.textContent = chosen;
  }

  /* ----------------------------------------------------------
     Retorno tátil no celular (Android) e "Voltar ao início" na home
     ---------------------------------------------------------- */
  document.addEventListener('pointerdown', (e) => {
    const target = e.target && e.target.closest
      ? e.target.closest('.nav__cta, .home__cta--accent, a.next[href*="conversar"], .form__submit, .notfound__cta, .fab, .end-note a')
      : null;
    if (!target) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try { navigator.vibrate(8); } catch (err) { /* sem suporte */ }
    }
  }, { passive: true });

  document.addEventListener('click', (e) => {
    const link = e.target && e.target.closest ? e.target.closest('.foot a[href="/"], .page-home .nav__brand[href="/"]') : null;
    if (!link || !document.body.classList.contains('page-home')) return;
    e.preventDefault();
    if (typeof window.__wbScrollTop === 'function') {
      window.__wbScrollTop();
    } else {
      window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    }
  });

  /* ----------------------------------------------------------
     Celular: botão flutuante "Conversar" e aviso de fim de página
     (fora da Conversar e da Recebido)
     ---------------------------------------------------------- */
  const mqMobile = matchMedia('(max-width: 899px)');
  const WA_HREF = 'https://wa.me/5598991815579?text=Ol%C3%A1%2C%20Wesley.%20Vim%20pelo%20site%20e%20quero%20conversar%20sobre%20o%20meu%20neg%C3%B3cio.';
  const ARROW = '<svg class="ico" aria-hidden="true"><use href="#i-arrow"/></svg>';
  const noCta = document.body.classList.contains('page-conversar') || document.body.classList.contains('page-obrigado');

  if (!noCta && 'IntersectionObserver' in window) {
    const mainEl = $('main');
    const hero = mainEl && (mainEl.firstElementChild || mainEl);
    const foot = $('.foot');
    const fab = document.createElement('a');
    fab.className = 'fab';
    fab.href = WA_HREF;
    fab.target = '_blank';
    fab.rel = 'noopener';
    fab.innerHTML = `<span>Conversar</span><span class="sr-only"> (abre em nova aba)</span>${ARROW}`;
    document.body.append(fab);

    let heroGone = false;
    let footSeen = false;
    let goingDown = false;
    let lastY = scrollY;
    let idleTimer = null;
    const syncFab = () => {
      fab.classList.toggle('is-in', mqMobile.matches && heroGone && !footSeen && !goingDown);
    };
    if (hero) {
      new IntersectionObserver(([en]) => {
        heroGone = !en.isIntersecting && en.boundingClientRect.bottom <= 0;
        syncFab();
      }).observe(hero);
    }
    if (foot) {
      new IntersectionObserver(([en]) => {
        footSeen = en.isIntersecting;
        syncFab();
      }).observe(foot);
    }
    // Rolando para baixo: esconde. Para cima, ou parou de rolar: volta.
    addEventListener('scroll', () => {
      const dy = scrollY - lastY;
      if (Math.abs(dy) < 6) return;
      lastY = scrollY;
      goingDown = dy > 0;
      syncFab();
      clearTimeout(idleTimer);
      if (goingDown) idleTimer = setTimeout(() => { goingDown = false; syncFab(); }, 450);
    }, { passive: true });
    mqMobile.addEventListener('change', syncFab);
  }

  const footEl = $('.foot');
  if (!noCta && footEl) {
    const note = document.createElement('p');
    note.className = 'end-note';
    note.innerHTML = `<span>Chegou ao fim. Falta só chamar.</span><a href="${WA_HREF}" target="_blank" rel="noopener">WhatsApp<span class="sr-only"> (abre em nova aba)</span>${ARROW}</a>`;
    footEl.before(note);
    const text = note.firstElementChild;
    const gsapOk = () => window.gsap && !reduced;
    const atBottom = () => innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
    let baseY = null;
    let pulling = false;
    addEventListener('touchstart', () => { baseY = null; }, { passive: true });
    addEventListener('touchmove', (e) => {
      if (!mqMobile.matches || !e.touches[0]) return;
      const y = e.touches[0].clientY;
      if (!atBottom()) { baseY = null; return; }
      if (baseY === null) { baseY = y; return; }
      const pull = baseY - y;
      if (pull < 10) return;
      note.classList.add('is-shown');
      if (!gsapOk()) return;
      pulling = true;
      // Elástico: quanto mais puxa, menos estica (no máximo ~40%)
      const stretch = 0.4 * (1 - 1 / (1 + pull / 140));
      window.gsap.set(text, { scaleY: 1 + stretch, scaleX: 1 - stretch * 0.25, transformOrigin: '50% 100%' });
    }, { passive: true });
    const release = () => {
      baseY = null;
      if (!pulling) return;
      pulling = false;
      window.gsap.to(text, { scaleY: 1, scaleX: 1, duration: 0.9, ease: 'elastic.out(1, 0.35)', overwrite: 'auto' });
    };
    addEventListener('touchend', release, { passive: true });
    addEventListener('touchcancel', release, { passive: true });
  }

  /* ----------------------------------------------------------
     Entradas com máscara editorial
     ---------------------------------------------------------- */
  const bits = $$('[data-reveal]');
  const first = bits.filter((el) => el.getBoundingClientRect().top < innerHeight);
  first.forEach((el, i) => el.style.setProperty('--i', i));
  const fonts = document.fonts
    ? Promise.race([
        Promise.all([
          document.fonts.load('400 1em "Libre Caslon Condensed"'),
          document.fonts.load('400 1em "DM Sans"'),
        ]),
        new Promise((r) => setTimeout(r, 1500)),
      ])
    : Promise.resolve();
  fonts.catch(() => {}).then(() => {
    root.classList.add('is-loaded');
    first.forEach((el) => el.classList.add('in'));
  });
  const rest = bits.filter((el) => !first.includes(el));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        en.target.classList.add('in');
        io.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    rest.forEach((el) => io.observe(el));
  } else {
    rest.forEach((el) => el.classList.add('in'));
  }

  /* ----------------------------------------------------------
     Menu (celular)
     ---------------------------------------------------------- */
  const burger = $('.burger');
  const menu = $('#menu');
  const menuLinks = menu ? $$('a', menu) : [];
  function setMenu(open, refocus = true) {
    if (!burger || !menu) return;
    if (open === root.classList.contains('menu-open')) return;
    root.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
    menu.setAttribute('aria-hidden', String(!open));
    menu.inert = !open;
    $$('main, .foot').forEach((el) => { el.inert = open; });
    document.body.style.overflow = open ? 'hidden' : '';
    window.dispatchEvent(new CustomEvent('wb:menu', { detail: { open } }));
    if (open && menuLinks.length) setTimeout(() => menuLinks[0].focus({ preventScroll: true }), 60);
    else if (refocus) burger.focus({ preventScroll: true });
  }
  if (burger) {
    burger.addEventListener('click', () => setMenu(!root.classList.contains('menu-open')));
    document.addEventListener('keydown', (e) => {
      if (!root.classList.contains('menu-open')) return;
      if (e.key === 'Escape') { e.preventDefault(); setMenu(false); return; }
      if (e.key !== 'Tab') return;
      const ring = [burger, ...menuLinks];
      const n = ring.length;
      const i = ring.indexOf(document.activeElement);
      e.preventDefault();
      ring[i < 0 ? 0 : (i + (e.shiftKey ? n - 1 : 1)) % n].focus();
    });
    matchMedia('(min-width: 900px)').addEventListener('change', (e) => { if (e.matches) setMenu(false, false); });
    addEventListener('pageshow', () => setMenu(false, false));
  }

  /* ----------------------------------------------------------
     Linhas que abrem e fecham (entregas e etapas)
     ---------------------------------------------------------- */
  $$('.row, .work').forEach((item) => {
    const head = $('.row__head, .work__head', item);
    if (!head) return;
    const sync = () => head.setAttribute('aria-expanded', String(item.classList.contains('open')));
    sync();
    head.addEventListener('click', () => {
      item.classList.toggle('open');
      sync();
      window.dispatchEvent(new CustomEvent('wb:accordion', {
        detail: { item, open: item.classList.contains('open') },
      }));
      window.dispatchEvent(new Event('wb:layout'));
    });
  });

  /* ----------------------------------------------------------
     Os 3 filtros do anúncio (O trabalho)
     ---------------------------------------------------------- */
  const filterTabs = $$('[data-filter-tab]');
  const filterPanels = $$('[data-filter-panel]');
  if (filterTabs.length && filterPanels.length) {
    // Fio da aba ativa: desliza e muda de largura até a aba escolhida
    const inkBar = $('.filters__tabs');
    let placeInk = () => {};
    if (inkBar) {
      const ink = document.createElement('span');
      ink.className = 'tab-ink';
      ink.setAttribute('aria-hidden', 'true');
      inkBar.append(ink);
      placeInk = () => {
        const t = filterTabs.find((x) => x.getAttribute('aria-selected') === 'true');
        if (!t) return;
        ink.style.width = `${t.offsetWidth}px`;
        ink.style.transform = `translate(${t.offsetLeft}px, ${t.offsetTop + t.offsetHeight - 4}px)`;
      };
      placeInk();
      requestAnimationFrame(() => requestAnimationFrame(() => ink.classList.add('is-ready')));
      addEventListener('resize', placeInk, { passive: true });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeInk).catch(() => {});
    }
    const activateTab = (idx, focusTab = false) => {
      filterTabs.forEach((tab, i) => {
        const on = i === idx;
        tab.setAttribute('aria-selected', String(on));
        tab.tabIndex = on ? 0 : -1;
        if (on && focusTab) tab.focus();
      });
      filterPanels.forEach((panel, i) => {
        panel.hidden = i !== idx;
      });
      placeInk();
      window.dispatchEvent(new Event('wb:layout'));
    };
    filterTabs.forEach((tab, i) => {
      tab.addEventListener('click', () => activateTab(i));
      tab.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        const next = (i + (e.key === 'ArrowRight' ? 1 : -1) + filterTabs.length) % filterTabs.length;
        activateTab(next, true);
      });
    });

    const tabBar = $('.filters__tabs');
    if (tabBar) {
      let swX = null;
      let swY = null;
      tabBar.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse') return;
        swX = e.clientX;
        swY = e.clientY;
      }, { passive: true });
      tabBar.addEventListener('pointerup', (e) => {
        if (swX === null || e.pointerType === 'mouse') return;
        const dx = e.clientX - swX;
        const dy = e.clientY - swY;
        swX = null;
        swY = null;
        if (Math.abs(dx) < 36 || Math.abs(dx) <= Math.abs(dy)) return;
        const cur = filterTabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
        const next = (cur + (dx < 0 ? 1 : -1) + filterTabs.length) % filterTabs.length;
        activateTab(next);
      }, { passive: true });
      tabBar.addEventListener('pointercancel', () => { swX = null; swY = null; });
    }
  }

  /* ----------------------------------------------------------
     Matriz 2x2 das quatro frentes (Processo - Etapa 01)
     ---------------------------------------------------------- */
  const matrixCards = $$('[data-matrix-card]');
  const matrixPanes = $$('[data-matrix-pane]');
  if (matrixCards.length && matrixPanes.length) {
    matrixCards.forEach((card, i) => {
      card.addEventListener('click', () => {
        matrixCards.forEach((c, j) => {
          const on = j === i;
          c.classList.toggle('is-active', on);
          c.setAttribute('aria-pressed', String(on));
        });
        matrixPanes.forEach((pane, j) => {
          pane.hidden = j !== i;
        });
      });
    });
  }

  /* ----------------------------------------------------------
     Página de obrigado: cumprimenta pelo nome e oferece fallback + cópia
     ---------------------------------------------------------- */
  const nomeEl = $('[data-nome]');
  if (nomeEl) {
    let n = '';
    try { n = sessionStorage.getItem('wb-nome') || ''; } catch (e) { /* sem storage */ }
    if (n) nomeEl.textContent = `, ${n}`;
  }
  const waFallback = $('[data-wa-fallback]');
  if (waFallback) {
    let waUrl = '';
    try { waUrl = sessionStorage.getItem('wb-wa-url') || ''; } catch (e) { /* sem storage */ }
    if (waUrl) waFallback.href = waUrl;
  }
  const copyBtn = $('[data-copy-summary]');
  if (copyBtn) {
    let waMsg = '';
    try { waMsg = sessionStorage.getItem('wb-wa-msg') || ''; } catch (e) { /* sem storage */ }
    if (waMsg) {
      copyBtn.hidden = false;
      const copyLabel = $('[data-copy-label]', copyBtn);
      const copyStatus = $('[data-copy-status]');
      const defaultText = copyLabel ? copyLabel.textContent : '';
      let copyTimer = null;
      copyBtn.addEventListener('click', async () => {
        let ok = false;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          try {
            await navigator.clipboard.writeText(waMsg);
            ok = true;
          } catch (e) { ok = false; }
        }
        if (!ok) {
          try {
            const ta = document.createElement('textarea');
            ta.value = waMsg;
            ta.setAttribute('readonly', '');
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.append(ta);
            ta.select();
            ok = document.execCommand('copy');
            ta.remove();
          } catch (e) { ok = false; }
        }
        if (ok && copyLabel) {
          copyBtn.classList.add('is-copied');
          copyLabel.textContent = 'Copiado. Agora é só colar.';
          if (copyStatus) copyStatus.textContent = 'Resumo das respostas copiado para a área de transferência.';
          window.dispatchEvent(new CustomEvent('wb:copied', { detail: { button: copyBtn } }));
          clearTimeout(copyTimer);
          copyTimer = setTimeout(() => {
            copyBtn.classList.remove('is-copied');
            copyLabel.textContent = defaultText;
            const checkPath = $('.ico-check', copyBtn);
            if (checkPath) checkPath.style.strokeDashoffset = '';
          }, 2500);
        }
      });
    }
  }

  /* ----------------------------------------------------------
     Formulário Conversar (3 etapas + progresso + Opção C WhatsApp)
     ---------------------------------------------------------- */
  const form = $('#form-conversar');
  if (!form) return;
  const statusEl = $('.form__status', form);
  const submitBtn = $('.form__submit', form);
  const fields = $$('.field', form);
  const steps = $$('.form__step', form);
  const stepBtns = $$('[data-step-jump]', form);
  const progCount = $('[data-progress-count]', form);
  const progBar = $('.form__bar-fill', form);
  const DRAFT = 'wb-conversar-v2-draft';
  const WA_NUMBER = '5598991815579';
  let currentStep = 1;
  const triedSteps = new Set();

  const MSG = {
    required: 'Falta preencher este campo.',
    email: 'Confira o e-mail. Parece faltar alguma coisa.',
    phone: 'Confira o número, com DDD.',
    general: 'Faltam campos obrigatórios. Só a última pergunta é opcional.',
    fail: 'Algo deu errado no envio. Tente de novo ou me chame direto no WhatsApp.',
  };

  const digitsOf = (v) => {
    let d = v.replace(/\D/g, '').replace(/^0+/, '');
    if (d.length > 11 && d.startsWith('55')) d = d.slice(2);
    return d.slice(0, 11);
  };
  const formatPhone = (d) => {
    if (!d) return '';
    if (d.length <= 2) return `(${d}`;
    if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  };
  const normalizeInsta = (v) => {
    const t = v.trim();
    if (!t) return '';
    const m = t.match(/instagram\.com\/([^?#\s]*)/i);
    if (m) {
      const seg = m[1].split('/').filter(Boolean);
      if (/^stories$/i.test(seg[0] || '') && seg[1] && !/^highlights$/i.test(seg[1])) return `@${seg[1]}`;
      if (!seg[0] || /^(p|reel|reels|tv|explore|stories|accounts|direct)$/i.test(seg[0])) return t;
      return `@${seg[0]}`;
    }
    if (/^(https?:\/\/|www\.)/i.test(t) || (!t.startsWith('@') && /\.(com|com\.br|net|org|br|io|co|digital|site|online|store|shop|app|dev|me|art|studio|agency|clinic|med\.br|adv\.br|arq\.br|eng\.br|odo\.br|vet\.br)(\/|$)/i.test(t))) {
      return t;
    }
    const handle = t.replace(/^@+/, '').replace(/\s+/g, '');
    return handle ? `@${handle}` : '';
  };

  function valueOf(field) {
    const radios = $$('input[type="radio"]', field);
    if (radios.length) return (radios.find((r) => r.checked) || {}).value || '';
    const el = $('input, textarea', field);
    return el ? el.value.trim() : '';
  }

  function check(field, full) {
    const name = field.dataset.field;
    if (name === 'incomodo') return '';
    const v = valueOf(field);
    if (!v) return MSG.required;
    if (!full) return '';
    if (name === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return MSG.email;
    if (name === 'whatsapp') { const n = digitsOf(v).length; if (n < 10 || n > 11) return MSG.phone; }
    return '';
  }

  function show(field, msg) {
    const err = $('.err', field);
    field.classList.toggle('is-invalid', !!msg);
    $$('input, textarea', field).forEach((el) => {
      if (msg) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
    });
    err.textContent = msg;
    err.hidden = !msg;
  }

  function say(msg) {
    statusEl.textContent = '';
    if (msg) setTimeout(() => { statusEl.textContent = msg; }, 50);
  }
  function syncStatus() {
    if (statusEl.textContent === MSG.general && !form.querySelector('.field.is-invalid')) statusEl.textContent = '';
  }

  function updateProgress() {
    const filled = fields.filter((f) => !!valueOf(f)).length;
    if (progCount) progCount.textContent = String(filled).padStart(2, '0');
    if (progBar) progBar.style.setProperty('--pct', (filled / fields.length).toFixed(4));
    stepBtns.forEach((btn) => {
      const sNum = Number(btn.dataset.stepJump);
      const stepEl = steps.find((s) => Number(s.dataset.step) === sNum);
      const stepFields = stepEl ? $$('.field', stepEl) : [];
      const done = stepFields.length > 0 && stepFields.every((f) => !check(f, true));
      btn.classList.toggle('is-done', done && sNum !== currentStep);
    });
  }

  function goToStep(n, focusFirst = true) {
    currentStep = n;
    steps.forEach((s) => s.classList.toggle('is-active', Number(s.dataset.step) === n));
    stepBtns.forEach((btn) => {
      const active = Number(btn.dataset.stepJump) === n;
      btn.classList.toggle('is-active', active);
      if (active) btn.setAttribute('aria-current', 'step');
      else btn.removeAttribute('aria-current');
    });
    updateProgress();
    const activeStep = steps.find((s) => Number(s.dataset.step) === n);
    if (activeStep && focusFirst) {
      const top = form.getBoundingClientRect().top;
      if (top < 60 || top > innerHeight * 0.6) {
        form.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      }
      const target = $('input:checked', activeStep) || $('input, textarea', activeStep);
      if (target) setTimeout(() => target.focus({ preventScroll: true }), 120);
    }
  }

  const phone = $('#f-whats');
  phone.addEventListener('beforeinput', (e) => {
    if (!/^insert/.test(e.inputType) || phone.selectionStart !== phone.selectionEnd) return;
    if (/^\(\d\d\) 9\d{4}-\d{4}$/.test(phone.value)) e.preventDefault();
  });
  phone.addEventListener('input', () => {
    const caret = phone.selectionStart ?? phone.value.length;
    const before = phone.value.slice(0, caret).replace(/\D/g, '').length;
    const v = formatPhone(digitsOf(phone.value));
    if (phone.value !== v) phone.value = v;
    if (document.activeElement !== phone) return;
    let i = 0;
    let seen = 0;
    while (i < v.length && seen < before) { if (/\d/.test(v[i])) seen += 1; i += 1; }
    phone.setSelectionRange(i, i);
  });
  const insta = $('#f-insta');
  insta.addEventListener('blur', () => { const v = normalizeInsta(insta.value); if (v !== insta.value) { insta.value = v; saveDraft(); } });
  const email = $('#f-email');
  email.addEventListener('blur', () => { const v = email.value.trim().toLowerCase(); if (v !== email.value) { email.value = v; saveDraft(); } });

  function validateStep(stepNum) {
    const stepEl = steps.find((s) => Number(s.dataset.step) === stepNum);
    if (!stepEl) return null;
    triedSteps.add(stepNum);
    if (stepEl.contains(insta)) insta.value = normalizeInsta(insta.value);
    if (stepEl.contains(email)) email.value = email.value.trim().toLowerCase();
    let firstInvalid = null;
    $$('.field', stepEl).forEach((f) => {
      const msg = check(f, true);
      show(f, msg);
      if (msg && !firstInvalid) firstInvalid = f;
    });
    return firstInvalid;
  }

  $$('[data-step-next]', form).forEach((btn) => {
    btn.addEventListener('click', () => {
      const invalid = validateStep(currentStep);
      if (invalid) {
        ($('input:checked', invalid) || $('input, textarea', invalid)).focus();
        return;
      }
      say('');
      goToStep(Math.min(steps.length, currentStep + 1));
    });
  });

  $$('[data-step-prev]', form).forEach((btn) => {
    btn.addEventListener('click', () => {
      say('');
      goToStep(Math.max(1, currentStep - 1));
    });
  });

  stepBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = Number(btn.dataset.stepJump);
      if (target === currentStep) return;
      if (target < currentStep) {
        say('');
        goToStep(target);
        return;
      }
      for (let s = currentStep; s < target; s += 1) {
        const invalid = validateStep(s);
        if (invalid) {
          if (s !== currentStep) goToStep(s, false);
          ($('input:checked', invalid) || $('input, textarea', invalid)).focus();
          return;
        }
      }
      say('');
      goToStep(target);
    });
  });

  form.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
    const el = e.target;
    if (!el.matches('input[type="text"], input[type="tel"], input[type="email"]')) return;
    e.preventDefault();
    const stepEl = el.closest('.form__step');
    const stepFields = stepEl ? $$('.field', stepEl) : fields;
    const i = stepFields.indexOf(el.closest('.field'));
    const next = stepFields[i + 1];
    if (next) {
      const target = $('input:checked', next) || $('input, textarea', next);
      if (target) target.focus();
      return;
    }
    const nextBtn = stepEl && $('[data-step-next]', stepEl);
    if (nextBtn) nextBtn.click();
  });

  form.addEventListener('input', (e) => {
    const field = e.target.closest('.field');
    saveDraft();
    updateProgress();
    const stepEl = field && field.closest('.form__step');
    const sNum = stepEl ? Number(stepEl.dataset.step) : currentStep;
    if (!triedSteps.has(sNum) || !field) return;
    const msg = check(field, false);
    if (!msg && field.classList.contains('is-invalid')) show(field, check(field, e.target.type === 'radio'));
    else if (msg) show(field, msg);
    syncStatus();
  });
  form.addEventListener('focusout', (e) => {
    const field = e.target.closest('.field');
    const stepEl = field && field.closest('.form__step');
    const sNum = stepEl ? Number(stepEl.dataset.step) : currentStep;
    if (!triedSteps.has(sNum) || !field) return;
    if (e.relatedTarget && field.contains(e.relatedTarget)) return;
    show(field, check(field, true));
    updateProgress();
    syncStatus();
  });

  function saveDraft() {
    const data = {};
    fields.forEach((f) => { data[f.dataset.field] = valueOf(f); });
    local.set(DRAFT, JSON.stringify(data));
  }
  (function restoreDraft() {
    let data = null;
    try { data = JSON.parse(local.get(DRAFT) || 'null'); } catch (e) { data = null; }
    if (!data) {
      updateProgress();
      return;
    }
    fields.forEach((f) => {
      const v = data[f.dataset.field];
      if (!v) return;
      const radios = $$('input[type="radio"]', f);
      if (radios.length) {
        const r = radios.find((x) => x.value === v);
        if (r) r.checked = true;
        return;
      }
      const el = $('input, textarea', f);
      if (el) el.value = v;
    });
    updateProgress();
  })();

  function buildWhatsAppMessage(p) {
    const lines = [
      'Olá, Wesley. Vim pelo site e preenchi os dados do meu negócio:',
      '',
      `Negócio: ${p.negocio}`,
      `Área: ${p.area}`,
      `Site ou Instagram: ${p.instagram}`,
      `Nome: ${p.nome}`,
      `WhatsApp: ${p.whatsapp}`,
      `E-mail: ${p.email}`,
      `Hoje o negócio anuncia: ${p.anuncia}`,
      `Quem cuida do marketing hoje: ${p.marketing}`,
    ];
    if (p.incomodo && p.incomodo.trim()) {
      lines.push(`Última vez que um cliente chegou e não fechou: ${p.incomodo.trim()}`);
    }
    return lines.join('\n');
  }

  function showDone(waUrl, waMsg) {
    local.del(DRAFT);
    try {
      sessionStorage.setItem('wb-nome', (form.elements.nome.value || '').trim().split(/\s+/)[0]);
      if (waUrl) sessionStorage.setItem('wb-wa-url', waUrl);
      if (waMsg) sessionStorage.setItem('wb-wa-msg', waMsg);
    } catch (e) { /* sem storage */ }
    location.href = 'obrigado.html';
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (submitBtn.getAttribute('aria-busy') === 'true') return;
    if (form.elements.hp_ref.value) { showDone('', ''); return; }

    steps.forEach((s) => triedSteps.add(Number(s.dataset.step)));
    insta.value = normalizeInsta(insta.value);
    email.value = email.value.trim().toLowerCase();

    let firstInvalid = null;
    fields.forEach((f) => {
      const msg = check(f, true);
      show(f, msg);
      if (msg && !firstInvalid) firstInvalid = f;
    });
    if (firstInvalid) {
      const targetStep = firstInvalid.closest('.form__step');
      if (targetStep && Number(targetStep.dataset.step) !== currentStep) {
        goToStep(Number(targetStep.dataset.step), false);
      }
      say(MSG.general);
      ($('input:checked', firstInvalid) || $('input, textarea', firstInvalid)).focus();
      return;
    }
    say('');

    try {
      const payload = Object.fromEntries(new FormData(form));
      delete payload.hp_ref;
      const waMsg = buildWhatsAppMessage(payload);
      const waUrl = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(waMsg)}`;
      submitBtn.setAttribute('aria-busy', 'true');
      submitBtn.setAttribute('aria-disabled', 'true');
      trackWhatsApp(waUrl, 'Formulário Conversar');
      window.open(waUrl, '_blank', 'noopener');
      showDone(waUrl, waMsg);
    } catch (err) {
      console.error(err);
      submitBtn.removeAttribute('aria-busy');
      submitBtn.removeAttribute('aria-disabled');
      say(MSG.fail);
    }
  });
})();

/* HOME: anúncio de exemplo que vira */
(() => {
  const stage = document.querySelector('.v2-dissect');
  if (!stage) return;
  const card = stage.querySelector('.v2-adcard');
  const btn = stage.querySelector('[data-flip]');
  const label = btn && btn.querySelector('.v2-flip__label');
  const front = stage.querySelector('.v2-ad--front');
  const back = stage.querySelector('.v2-ad--back');
  if (btn) btn.addEventListener('click', () => {
    const on = btn.getAttribute('aria-pressed') !== 'true';
    btn.setAttribute('aria-pressed', String(on));
    card.classList.toggle('is-flipped', on);
    stage.classList.toggle('is-flipped', on);
    front.setAttribute('aria-hidden', String(on));
    back.setAttribute('aria-hidden', String(!on));
    if (label) label.textContent = on ? 'Ver o anúncio comum' : 'Ver a versão que passa nos filtros';
    // se o topo do cartão estiver fora da tela (celular), sobe até ele para mostrar a virada
    const navh = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--navh')) || 60;
    const top = card.getBoundingClientRect().top;
    if (top < navh + 8) {
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      scrollTo({ top: scrollY + top - navh - 16, behavior: reduce ? 'auto' : 'smooth' });
    }
  });
  stage.querySelectorAll('[data-note]').forEach((li) => {
    const parts = stage.querySelectorAll('.v2-ad--front [data-pin="' + li.dataset.note + '"]');
    const lit = (v) => parts.forEach((p) => p.classList.toggle('is-lit', v));
    li.addEventListener('mouseenter', () => lit(true));
    li.addEventListener('mouseleave', () => lit(false));
  });
})();

/* Manifesto: liga marca-texto, sublinhado e carimbo quando a frase chega ao meio da tela */
(() => {
  const marks = document.querySelectorAll('.v2-manifesto .mk, .v2-manifesto .squig, .v2-manifesto .gd');
  if (!marks.length) return;
  if (!('IntersectionObserver' in window)) { marks.forEach((m) => m.classList.add('is-on')); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add('is-on'); io.unobserve(en.target); }
    });
  }, { rootMargin: '0px 0px -30% 0px', threshold: 0.6 });
  marks.forEach((m) => io.observe(m));
})();
