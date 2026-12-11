/* Автошкола «Антарес» — interactions (vanilla JS, no deps) */
(() => {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const norm = (s) => String(s || '').toLowerCase().replace(/[ʼ’'`]/g, '').replace(/ё/g, 'е').trim();
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- year ---------- */
  $$('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });

  /* ---------- header scroll state ---------- */
  const header = $('.header');
  const onScroll = () => header && header.classList.toggle('is-scrolled', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- mobile menu ---------- */
  const burger = $('.burger');
  const menu = $('#mobile-menu');
  const setMenu = (open) => {
    if (!menu || !burger) return;
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Закрити меню' : 'Відкрити меню');
    document.body.classList.toggle('menu-open', open);
    if (open) { menu.hidden = false; requestAnimationFrame(() => menu.classList.add('is-open')); }
    else { menu.classList.remove('is-open'); setTimeout(() => { if (!menu.classList.contains('is-open')) menu.hidden = true; }, 320); }
  };
  burger && burger.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
  menu && menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('menu-open')) { setMenu(false); burger.focus(); } });
  matchMedia('(min-width: 1181px)').addEventListener('change', (e) => e.matches && setMenu(false));

  /* ---------- reveal on scroll ---------- */
  const reveals = $$('.reveal');
  if ('IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    reveals.forEach((el) => io.observe(el));
  } else reveals.forEach((el) => el.classList.add('is-in'));

  /* ---------- cities data ---------- */
  let cities = [];
  const dataEl = $('#cities-data');
  if (dataEl) { try { cities = JSON.parse(dataEl.textContent).map(([name, url, count, alias]) => ({ name, url, count, key: norm(name + ' ' + (alias || '')) })); } catch (e) { /* noop */ } }
  const plural = (n, a, b, c) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? a : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? b : c; };

  /* ---------- hero finder (combobox) ---------- */
  const finder = $('[data-finder]');
  if (finder && cities.length) {
    const input = $('.finder__input', finder);
    const list = $('.finder__list', finder);
    const goBtn = $('[data-finder-go]', finder);
    let results = [];
    let active = -1;

    const highlight = (name, q) => {
      if (!q) return name;
      const i = norm(name).indexOf(q);
      if (i < 0) return name;
      return name.slice(0, i) + '<mark>' + name.slice(i, i + q.length) + '</mark>' + name.slice(i + q.length);
    };
    const search = (q) => {
      q = norm(q);
      if (!q) return cities.slice().sort((a, b) => b.count - a.count).slice(0, 8);
      const starts = cities.filter((c) => norm(c.name).startsWith(q));
      const contains = cities.filter((c) => !starts.includes(c) && c.key.includes(q));
      return starts.concat(contains);
    };
    const render = () => {
      const q = norm(input.value);
      results = search(q);
      active = results.length ? 0 : -1;
      list.innerHTML = results.length
        ? results.map((c, i) => `<a class="finder__option" role="option" id="fo-${i}" href="${c.url}" aria-selected="${i === active}"><b>${highlight(c.name, q)}</b><small>${c.count} ${plural(c.count, 'філія', 'філії', 'філій')}</small></a>`).join('')
        : `<div class="finder__empty">Міста «${input.value.replace(/[<>&"]/g, '')}» поки немає в мережі. <a href="https://avtoshkolaantares.online/"><b>Навчання онлайн</b></a> або <a href="#zapys"><b>залиште заявку</b></a>.</div>`;
      open(true);
      sync();
    };
    const sync = () => {
      $$('.finder__option', list).forEach((el, i) => el.setAttribute('aria-selected', String(i === active)));
      if (active >= 0) { input.setAttribute('aria-activedescendant', 'fo-' + active); const el = $('#fo-' + active); el && el.scrollIntoView({ block: 'nearest' }); }
      else input.removeAttribute('aria-activedescendant');
    };
    const open = (v) => { list.classList.toggle('is-open', v); input.setAttribute('aria-expanded', String(v)); };
    const go = () => {
      if (!results.length) results = search(input.value);
      const target = results[active >= 0 ? active : 0];
      if (target && norm(input.value)) location.href = target.url;
      else if (target && !norm(input.value)) { input.focus(); render(); }
      else location.hash = 'zapys';
    };
    input.addEventListener('input', render);
    input.addEventListener('focus', render);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); if (!list.classList.contains('is-open')) render(); active = Math.min(active + 1, results.length - 1); sync(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(active - 1, 0); sync(); }
      else if (e.key === 'Enter') { e.preventDefault(); go(); }
      else if (e.key === 'Escape') { open(false); }
    });
    goBtn && goBtn.addEventListener('click', go);
    document.addEventListener('click', (e) => { if (!finder.contains(e.target)) open(false); });
  }

  /* ---------- home: city grid filter ---------- */
  const cityFilter = $('[data-city-filter]');
  if (cityFilter) {
    const links = $$('#city-grid .city-link');
    const empty = $('[data-city-empty]');
    const counter = $('[data-city-count]');
    const initial = counter ? counter.innerHTML : '';
    cityFilter.addEventListener('input', () => {
      const q = norm(cityFilter.value);
      let shown = 0;
      links.forEach((a) => {
        const ok = !q || norm(a.dataset.name).includes(q) || a.hasAttribute('data-always');
        a.hidden = !ok;
        if (ok && !a.hasAttribute('data-always')) shown++;
      });
      if (empty) empty.hidden = shown > 0;
      if (counter) counter.innerHTML = q ? `Знайдено: <b>${shown}</b> ${plural(shown, 'місто', 'міста', 'міст')}` : initial;
    });
  }

  /* ---------- directory filter ---------- */
  const dirSearch = $('[data-dir-search]');
  if (dirSearch) {
    const cityEls = $$('.dir-city');
    const letterEls = $$('[data-letter-head]');
    const alphaLinks = $$('.alpha a');
    const empty = $('[data-dir-empty]');
    const count = $('[data-dir-count]');
    const apply = () => {
      const q = norm(dirSearch.value);
      const qd = q.replace(/\D/g, '');
      let nCities = 0, nBranches = 0;
      const visibleLetters = new Set();
      cityEls.forEach((c) => {
        const cityMatch = !q || norm(c.dataset.city).includes(q);
        let any = false;
        $$('.branch', c).forEach((b) => {
          const s = b.dataset.search;
          const ok = cityMatch || norm(s).includes(q) || (qd.length >= 3 && s.replace(/\s/g, '').includes(qd) && /^[\d\s()+-]+$/.test(q));
          b.hidden = !ok;
          if (ok) { any = true; nBranches++; }
        });
        c.hidden = !any;
        if (any) { nCities++; visibleLetters.add(c.dataset.letter); }
      });
      letterEls.forEach((l) => { l.hidden = !visibleLetters.has(l.dataset.letterHead); });
      alphaLinks.forEach((a) => a.setAttribute('aria-disabled', String(!visibleLetters.has(a.dataset.letter))));
      if (empty) empty.hidden = nCities > 0;
      if (count) count.textContent = `Показано ${nCities} ${plural(nCities, 'місто', 'міста', 'міст')} · ${nBranches} ${plural(nBranches, 'філію', 'філії', 'філій')}`;
    };
    let t;
    dirSearch.addEventListener('input', () => { clearTimeout(t); t = setTimeout(apply, 80); });
    const qs = new URLSearchParams(location.search).get('q');
    if (qs) { dirSearch.value = qs; apply(); }
  }

  /* ---------- constellation tooltip ---------- */
  $$('[data-constellation]').forEach((box) => {
    const tip = $('.constellation__tip', box);
    const svg = $('svg', box);
    const show = (a) => {
      const dot = $('.constellation__dot', a);
      const sb = svg.getBoundingClientRect();
      const vb = svg.viewBox.baseVal;
      const k = Math.min(sb.width / vb.width, sb.height / vb.height);
      const ox = (sb.width - vb.width * k) / 2, oy = (sb.height - vb.height * k) / 2;
      const x = ox + dot.cx.baseVal.value * k;
      const y = oy + dot.cy.baseVal.value * k;
      const n = +a.dataset.count;
      tip.innerHTML = `<b>${a.dataset.city}</b><span>${n} ${plural(n, 'філія', 'філії', 'філій')} · перейти на сайт</span>`;
      tip.style.left = x + 'px';
      tip.style.top = y + 'px';
      tip.classList.add('is-visible');
    };
    const hide = () => tip.classList.remove('is-visible');
    $$('.constellation__city', box).forEach((a) => {
      a.addEventListener('mouseenter', () => show(a));
      a.addEventListener('focus', () => show(a));
      a.addEventListener('mouseleave', hide);
      a.addEventListener('blur', hide);
    });
  });

  /* ---------- Bitrix24 CRM forms: lazy load when near viewport ---------- */
  const loadB24 = (slot) => {
    if (slot.dataset.loaded) return;
    slot.dataset.loaded = '1';
    const s = document.createElement('script');
    s.setAttribute('data-b24-form', slot.dataset.b24Form);
    s.setAttribute('data-skip-moving', 'true');
    s.text = `(function(w,d,u){var s=d.createElement('script');s.async=true;s.src=u+'?'+(Date.now()/180000|0);var h=d.getElementsByTagName('script')[0];h.parentNode.insertBefore(s,h);})(window,document,'${slot.dataset.b24Loader}');`;
    slot.appendChild(s);
    const loading = $('.form-loading', slot);
    const fallback = $('.form-fallback', slot);
    const ready = () => !!slot.querySelector('.b24-form, .b24-form-wrapper, iframe');
    const mo = new MutationObserver(() => { if (ready()) { loading && (loading.hidden = true); mo.disconnect(); } });
    mo.observe(slot, { childList: true, subtree: true });
    setTimeout(() => {
      if (!ready()) { mo.disconnect(); if (loading) loading.hidden = true; if (fallback) fallback.hidden = false; }
    }, 9000);
  };
  const slots = $$('.b24-slot');
  if (slots.length) {
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((en) => en.forEach((e) => { if (e.isIntersecting) { loadB24(e.target); io.unobserve(e.target); } }), { rootMargin: '600px 0px' });
      slots.forEach((s) => io.observe(s));
    } else slots.forEach(loadB24);
    if (location.hash === '#zapys') slots.forEach(loadB24);
    addEventListener('hashchange', () => { if (location.hash === '#zapys') slots.forEach(loadB24); });
  }

  /* ---------- sticky mobile CTA ---------- */
  const mcta = $('.mobile-cta');
  if (mcta) {
    const hero = $('.hero');
    const lead = $('#zapys');
    let heroOut = false, leadIn = false;
    const upd = () => {
      const v = heroOut && !leadIn;
      mcta.classList.toggle('is-visible', v);
      mcta.setAttribute('aria-hidden', String(!v));
      $$('a', mcta).forEach((a) => a.tabIndex = v ? 0 : -1);
    };
    if ('IntersectionObserver' in window) {
      if (hero) new IntersectionObserver(([e]) => { heroOut = !e.isIntersecting; upd(); }).observe(hero); else heroOut = true;
      if (lead) new IntersectionObserver(([e]) => { leadIn = e.isIntersecting; upd(); }, { threshold: 0.15 }).observe(lead);
    }
  }

  /* ---------- PDR iframe: pass through query string, load lazily ---------- */
  const pdr = $('#testing-content');
  if (pdr) {
    const src = pdr.dataset.src + location.search;
    const load = () => { if (!pdr.src) pdr.src = src; };
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { load(); io.disconnect(); } }, { rootMargin: '400px 0px' });
      io.observe(pdr);
    } else load();
  }

  /* ---------- certificate: remember chosen nominal for the form ---------- */
  $$('[data-cert]').forEach((a) => a.addEventListener('click', () => {
    const t = $('#zapys .form-card__head p');
    if (t) t.innerHTML = `Обраний номінал: <b>${Number(a.dataset.cert).toLocaleString('uk-UA')} ₴</b>. Вкажіть його у формі або повідомте менеджеру.`;
  }));

  /* ---------- analytics hooks for CTA clicks ---------- */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="tel:"], a[data-cta], a[href*="t.me/"]');
    if (!a) return;
    const type = a.href.startsWith('tel:') ? 'phone_click' : a.href.includes('t.me/') ? 'telegram_click' : 'cta_click';
    (window.dataLayer = window.dataLayer || []).push({ event: type, cta: a.dataset.cta || a.getAttribute('href') });
    if (type === 'phone_click' && window.fbq) window.fbq('track', 'Contact');
  });
})();
