#!/usr/bin/env node
/**
 * Static site builder for avtoshkolaantares.ua (no dependencies).
 *   node build.mjs
 * Reads src/pages/*.html + src/partials/*.html + src/data/branches.json
 * and writes ready-to-host HTML into the repo root.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(ROOT, 'src');
const SITE = 'https://avtoshkolaantares.ua';
const read = (p) => fs.readFileSync(path.join(SRC, p), 'utf8');

/* ---------------- data ---------------- */
const ALIASES = {
  'Самар': 'Новомосковськ',
  'Покров': 'Орджонікідзе',
  "Кам'янське": 'Дніпродзержинськ',
  'Кропивницький': 'Кіровоград',
  'Горішні Плавні': 'Комсомольськ',
  'Київ': 'Kyiv Kiev',
  'Дніпро': 'Dnipro',
  'Запоріжжя': 'Zaporizhzhia',
  'Одеса': 'Odesa',
  'Харків': 'Kharkiv',
  'Львів': 'Lviv',
};

const fmtPhone = (raw) => {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('38')) d = d.slice(2);
  if (d.length !== 10) return null;
  return { tel: '+38' + d, text: `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6, 8)}-${d.slice(8)}` };
};

const raw = JSON.parse(read('data/branches.json'));
const collator = new Intl.Collator('uk');
const cities = raw.map((c) => {
  const branches = c.branches.map((b) => ({
    title: b.title.replace(/\s+/g, ' ').trim(),
    url: 'https://' + b.url.replace(/^https?:\/\//, ''),
    lat: parseFloat(b.lat), lng: parseFloat(b.lng),
    phones: [b.phone1, b.phone2].map(fmtPhone).filter(Boolean),
  }));
  const pts = branches.filter((b) => Number.isFinite(b.lat) && Number.isFinite(b.lng));
  return {
    name: c.city,
    url: 'https://' + c.url,
    alias: ALIASES[c.city] || '',
    branches,
    lat: pts.reduce((s, b) => s + b.lat, 0) / (pts.length || 1),
    lng: pts.reduce((s, b) => s + b.lng, 0) / (pts.length || 1),
  };
}).sort((a, b) => collator.compare(a.name, b.name));

const cityCount = cities.length;
const LETTERS = [...new Set(cities.map((c) => c.name[0].toUpperCase()))];
const branchCount = cities.reduce((s, c) => s + c.branches.length, 0);

/* ---------------- helpers ---------------- */
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const plural = (n, one, few, many) => {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
};
const branchesLabel = (n) => `${n} ${plural(n, 'філія', 'філії', 'філій')}`;
const icon = (name) => {
  const fill = ['telegram', 'facebook', 'tiktok', 'youtube', 'paw', 'instagram'].includes(name);
  const cls = 'icon' + (fill ? ' icon--fill' : '') + (name === 'arrow' ? ' icon--arrow' : '');
  return `<svg class="${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
};

const SOCIALS = [
  ['https://t.me/AvtoshkolaAntares_bot?start=66b1ef5043e2e6c703072077', 'telegram', 'Telegram-бот'],
  ['https://www.instagram.com/antares_avtoshkola/', 'instagram', 'Instagram'],
  ['https://www.facebook.com/AntaresAvtoshkola', 'facebook', 'Facebook'],
  ['https://www.tiktok.com/@avtoshkola_antares', 'tiktok', 'TikTok'],
  ['https://www.youtube.com/channel/UCUVruLoNOK0QHAIsh2y7Xeg', 'youtube', 'YouTube'],
];
const socialsHtml = SOCIALS.map(([href, ic, label]) =>
  `<a href="${href}" target="_blank" rel="noopener" aria-label="${label}">${icon(ic)}</a>`).join('');

/* ---------------- renderers ---------------- */
function cityGrid() {
  const links = cities.map((c) =>
    `<a class="city-link" href="${c.url}" data-name="${esc((c.name + ' ' + c.alias).toLowerCase())}">${esc(c.name)}<small>${branchesLabel(c.branches.length)}</small></a>`).join('\n');
  return `<div class="city-grid" id="city-grid">
${links}
<a class="city-link city-link--online" href="https://avtoshkolaantares.online/" data-name="онлайн online навчання онлайн" data-always>Навчання онлайн<small>з будь-якого міста</small></a>
</div>`;
}

function citiesJson() {
  const data = cities.map((c) => [c.name, c.url, c.branches.length, c.alias]);
  return `<script type="application/json" id="cities-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
}

function topCities() {
  return '<div class="top-cities">' + [...cities].sort((a, b) => b.branches.length - a.branches.length).slice(0, 6)
    .map((c) => `<span>${esc(c.name)} <b>${c.branches.length}</b></span>`).join('') + '</div>';
}

function alphaIndex() {
  return `<nav class="alpha" aria-label="Міста за абеткою">${LETTERS.map((l, i) => `<a href="#letter-${i}" data-letter="${l}">${l}</a>`).join('')}</nav>`;
}

function directory() {
  let html = '';
  let cur = '';
  for (const c of cities) {
    const L = c.name[0].toUpperCase();
    if (L !== cur) {
      cur = L;
      html += `<p class="dir-letter" id="letter-${LETTERS.indexOf(L)}" data-letter-head="${L}" aria-hidden="true">${L}</p>\n`;
    }
    const branches = c.branches.map((b) => {
      const phones = b.phones.map((p) => `<a href="tel:${p.tel}">${p.text}</a>`).join('');
      const map = Number.isFinite(b.lat) ? `<a class="pill-link" href="https://www.google.com/maps/search/?api=1&amp;query=${b.lat},${b.lng}" target="_blank" rel="noopener">${icon('pin')} На мапі</a>` : '';
      const search = (c.name + ' ' + c.alias + ' ' + b.title + ' ' + b.phones.map((p) => p.text.replace(/\D/g, '')).join(' ')).toLowerCase();
      return `<div class="branch" data-search="${esc(search)}">
  <p class="branch__addr">${icon('pin')}<span>${esc(b.title)}</span></p>
  ${phones ? `<p class="branch__phones">${phones}</p>` : ''}
  <p class="branch__actions"><a class="pill-link" href="${esc(b.url)}">${icon('calendar')} Розклад занять</a>${map}</p>
</div>`;
    }).join('\n');
    html += `<article class="dir-city" data-city="${esc((c.name + ' ' + c.alias).toLowerCase())}" data-letter="${L}">
  <header class="dir-city__head">
    <h2>${esc(c.name)} <small>${branchesLabel(c.branches.length)}</small></h2>
    <a class="btn btn--dark btn--sm" href="${c.url}">Сайт автошколи ${icon('arrow')}</a>
  </header>
  <div class="branches">
${branches}
  </div>
</article>\n`;
  }
  return html;
}

/* Constellation: every star is a city of the network, linked by a minimum spanning tree */
function constellation() {
  const W = 600, PAD = 30;
  const k = Math.cos((48.5 * Math.PI) / 180);
  const pts = cities.filter((c) => Number.isFinite(c.lat)).map((c) => ({ ...c, x: c.lng * k, y: -c.lat }));
  const minX = Math.min(...pts.map((p) => p.x)), maxX = Math.max(...pts.map((p) => p.x));
  const minY = Math.min(...pts.map((p) => p.y)), maxY = Math.max(...pts.map((p) => p.y));
  const s = (W - 2 * PAD) / (maxX - minX);
  const H = Math.round((maxY - minY) * s + 2 * PAD);
  const ox = (W - (maxX - minX) * s) / 2, oy = (H - (maxY - minY) * s) / 2;
  pts.forEach((p) => { p.px = +(ox + (p.x - minX) * s).toFixed(1); p.py = +(oy + (p.y - minY) * s).toFixed(1); });

  // Prim's MST
  const inTree = new Set([0]); const edges = [];
  const d = (a, b) => Math.hypot(a.px - b.px, a.py - b.py);
  while (inTree.size < pts.length) {
    let best = null;
    for (const i of inTree) for (let j = 0; j < pts.length; j++) {
      if (inTree.has(j)) continue;
      const dist = d(pts[i], pts[j]);
      if (!best || dist < best[2]) best = [i, j, dist];
    }
    inTree.add(best[1]); edges.push(best);
  }
  const LABELS = { 'Київ': [12, -10], 'Львів': [-12, 4, 'end'], 'Одеса': [12, 14], 'Харків': [12, 4], 'Дніпро': [14, -8], 'Запоріжжя': [12, 18], 'Вінниця': [0, 22, 'middle'], 'Полтава': [12, 14], 'Чернігів': [12, 4], 'Ужгород': [0, 20, 'middle'], 'Чернівці': [0, 20, 'middle'], 'Суми': [12, 4], 'Миколаїв': [-12, 4, 'end'], 'Кривий Ріг': [-12, 16, 'end'], 'Житомир': [0, -14, 'middle'], 'Луцьк': [0, -14, 'middle'], 'Черкаси': [0, -14, 'middle'] };
  const MAJOR = new Set(['Київ', 'Дніпро', 'Запоріжжя', 'Одеса', 'Харків', 'Львів', 'Кривий Ріг']);
  const lines = edges.map(([a, b]) => `<line class="constellation__edge" x1="${pts[a].px}" y1="${pts[a].py}" x2="${pts[b].px}" y2="${pts[b].py}"/>`).join('');
  const stars = pts.map((p, i) => {
    const n = p.branches.length;
    const r = +(2.4 + Math.sqrt(n) * 1.45).toFixed(1);
    const lab = LABELS[p.name];
    const label = lab ? `<text class="constellation__label${MAJOR.has(p.name) ? ' constellation__label--major' : ''}" x="${(p.px + lab[0]).toFixed(1)}" y="${(p.py + lab[1]).toFixed(1)}"${lab[2] ? ` text-anchor="${lab[2]}"` : ''}>${esc(p.name)}</text>` : '';
    const tw = i % 3 === 0 ? ` class="constellation__twinkle" style="animation-delay:${((i * 0.37) % 4).toFixed(2)}s"` : '';
    return `<a class="constellation__city" href="${p.url}" data-city="${esc(p.name)}" data-count="${n}" aria-label="${esc(p.name)} — ${branchesLabel(n)}">
<circle class="constellation__glow" cx="${p.px}" cy="${p.py}" r="${(r * 4.2).toFixed(1)}"/>
<circle class="constellation__ring" cx="${p.px}" cy="${p.py}" r="${(r + 5).toFixed(1)}"/>
<g${tw}><circle class="constellation__dot" cx="${p.px}" cy="${p.py}" r="${r}"/></g>${label}</a>`;
  }).join('\n');
  return `<div class="constellation" data-constellation>
<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="Мапа міст мережі «Антарес»: ${cityCount} міст">
<defs><radialGradient id="starGlow"><stop offset="0" stop-color="#ffcd1d" stop-opacity=".45"/><stop offset="1" stop-color="#ffcd1d" stop-opacity="0"/></radialGradient></defs>
<g>${lines}</g>
${stars}
</svg>
<div class="constellation__tip" role="status" aria-live="polite"></div>
</div>`;
}

function lead(opts) {
  const o = { form: 'inline/374/zn2w25', loader: 'https://cdn.bitrix24.eu/b9419493/crm/form/loader_374.js', eyebrow: 'Запис до автошколи', title: 'Запишіться на навчання — <span class="mark">це займе хвилину</span>', text: 'Залиште заявку, і автошкола «Антарес» звʼяжеться з вами, щоб розповісти про умови навчання у вашому місті. Або скористайтеся зручним каналом звʼязку.', formTitle: 'Заявка на навчання', formText: 'Заповніть форму — ми передзвонимо.', phone: ['+380686807070', '(068) 680-70-70', 'Телефон мережі'], ...opts };
  return `<section class="section section--dark section--pattern" id="zapys" aria-labelledby="zapys-title">
  <div class="container lead-box">
    <div class="lead-box__content reveal">
      <p class="eyebrow">${o.eyebrow}</p>
      <h2 class="h2" id="zapys-title">${o.title}</h2>
      <p class="lead">${o.text}</p>
      <div class="contact-list">
        <a class="contact-item" href="tel:${o.phone[0]}"><span class="contact-item__icon">${icon('phone')}</span><span><b>${o.phone[1]}</b><span>${o.phone[2]}</span></span>${icon('arrow')}</a>
        <a class="contact-item" href="https://t.me/AvtoshkolaAntares_bot?start=66b1ef5043e2e6c703072077" target="_blank" rel="noopener"><span class="contact-item__icon contact-item__icon--tg">${icon('telegram')}</span><span><b>Telegram-бот</b><span>Напишіть нам у месенджері</span></span>${icon('arrow')}</a>
        ${o.noCities ? '' : `<a class="contact-item" href="{{root}}avtoshkoly/"><span class="contact-item__icon">${icon('pin')}</span><span><b>Філії та телефони</b><span>${cityCount} міст · ${branchCount} адрес</span></span>${icon('arrow')}</a>`}
      </div>
    </div>
    <div class="form-card reveal" style="--d:.1s">
      <div class="form-card__head">
        <h3>${o.formTitle}</h3>
        <p>${o.formText}</p>
      </div>
      <div class="b24-slot" data-b24-form="${o.form}" data-b24-loader="${o.loader}">
        <div class="form-loading" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
        <div class="form-fallback" hidden>
          <p>Не вдалося завантажити форму. Залиште заявку за телефоном або в Telegram — це так само швидко.</p>
          <a class="btn btn--primary btn--block" href="tel:${o.phone[0]}">${icon('phone')} ${o.phone[1]}</a>
          <a class="btn btn--outline btn--block" href="https://t.me/AvtoshkolaAntares_bot?start=66b1ef5043e2e6c703072077" target="_blank" rel="noopener">${icon('telegram')} Написати в Telegram</a>
        </div>
        <noscript><p>Для заявки зателефонуйте: <a href="tel:${o.phone[0]}">${o.phone[1]}</a></p></noscript>
      </div>
      <p class="form-card__note">${icon('lock')} Ваші дані не передаються третім особам</p>
    </div>
  </div>
</section>`;
}

/* ---------------- head ---------------- */
function head(meta, root) {
  const url = SITE + meta.path;
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'DrivingSchool',
    name: 'Автошкола «Антарес»',
    alternateName: 'Мережа автошкіл «Антарес»',
    url: SITE + '/',
    logo: SITE + '/assets/img/logo-light.svg',
    telephone: '+380686807070',
    areaServed: 'UA',
    sameAs: SOCIALS.slice(1).map((s) => s[0]),
    ...(meta.ld || {}),
  };
  const base = meta.dynamicBase ? `\n<script>document.write('<base href="'+(location.hostname.endsWith('github.io')?'/'+location.pathname.split('/')[1]+'/':'/')+'">')</script>` : '';
  return `<meta charset="utf-8">${base}
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(meta.title)}</title>
<meta name="description" content="${esc(meta.description)}">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="#1c1c20">
<meta property="og:type" content="website">
<meta property="og:locale" content="uk_UA">
<meta property="og:site_name" content="Автошкола «Антарес»">
<meta property="og:title" content="${esc(meta.ogTitle || meta.title)}">
<meta property="og:description" content="${esc(meta.description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/assets/img/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${root}assets/favicon/favicon.svg" type="image/svg+xml">
<link rel="icon" href="${root}assets/favicon/favicon-32x32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="${root}assets/favicon/apple-touch-icon.png">
<link rel="manifest" href="${root}assets/favicon/site.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400..800&amp;display=swap">
<link rel="stylesheet" href="${root}assets/css/main.css?v={{v}}">
<script>document.documentElement.classList.add('js')</script>
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<!-- Google Tag Manager -->
<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','GTM-TVJX4SDP');</script>
<!-- Meta Pixel -->
<script>!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','617917123194583');fbq('track','PageView');</script>`;
}

/* ---------------- build ---------------- */
const partials = Object.fromEntries(fs.readdirSync(path.join(SRC, 'partials')).map((f) => [f.replace('.html', ''), read('partials/' + f)]));
const version = Date.now().toString(36);
const pages = fs.readdirSync(path.join(SRC, 'pages')).filter((f) => f.endsWith('.html'));

for (const file of pages) {
  let src = read('pages/' + file);
  const m = src.match(/^<!--meta\s*([\s\S]*?)-->\s*/);
  if (!m) throw new Error('No meta in ' + file);
  const meta = JSON.parse(m[1]);
  src = src.slice(m[0].length);
  const depth = meta.path.split('/').filter(Boolean).length;
  const root = meta.root !== undefined ? meta.root : (depth ? '../'.repeat(depth) : './');

  let html = `<!DOCTYPE html>
<html lang="uk">
<head>
${head(meta, root)}
</head>
<body class="has-mobile-cta page-${meta.key}">
<noscript><iframe title="Google Tag Manager" src="https://www.googletagmanager.com/ns.html?id=GTM-TVJX4SDP" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>
${partials.icons}
${partials.header}
<main id="main">
${src}
</main>
${partials.footer}
<script src="${root}assets/js/main.js?v={{v}}" defer></script>
</body>
</html>
`;
  html = html
    .replace(/<!--\s*@lead\s*(\{[\s\S]*?\})?\s*-->/g, (_, j) => lead(j ? JSON.parse(j) : {}))
    .replace(/<!--\s*@cityGrid\s*-->/g, cityGrid)
    .replace(/<!--\s*@citiesJson\s*-->/g, citiesJson)
    .replace(/<!--\s*@constellation\s*-->/g, constellation)
    .replace(/<!--\s*@alpha\s*-->/g, alphaIndex)
    .replace(/<!--\s*@topCities\s*-->/g, topCities)
    .replace(/<!--\s*@directory\s*-->/g, directory)
    .replace(/\{\{socials\}\}/g, socialsHtml)
    .replace(/\{\{i:([\w-]+)\}\}/g, (_, n) => icon(n))
    .replace(/\{\{toggle\}\}/g, '<span class="qa__toggle" aria-hidden="true"></span>')
    .replace(/\{\{ctaHref\}\}/g, '#zapys')
    .replace(/\{\{ctaLabel\}\}/g, meta.ctaLabel || 'Записатися')
    .replace(/\{\{stickyLabel\}\}/g, meta.stickyLabel || 'Записатися до автошколи')
    .replace(/\{\{root\}\}/g, root)
    .replace(/\{\{v\}\}/g, version)
    .replace(/\{\{cityCount\}\}/g, cityCount)
    .replace(/\{\{branchCount\}\}/g, branchCount)
    .replace(/\{\{citiesWord\}\}/g, plural(cityCount, 'місто', 'міста', 'міст'))
    .replace(/\{\{branchesWord\}\}/g, plural(branchCount, 'філія', 'філії', 'філій'))
    .replace(/data-key="(\w+)"/g, (s, k) => (k === meta.key ? `${s} aria-current="page"` : s));

  const out = path.join(ROOT, meta.out || path.join(meta.path, 'index.html'));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html);
  console.log('✓', path.relative(ROOT, out));
}

/* sitemap + robots */
const urls = pages.map((f) => JSON.parse(read('pages/' + f).match(/^<!--meta\s*([\s\S]*?)-->/)[1])).filter((m) => !m.noindex);
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((m) => `  <url><loc>${SITE}${m.path}</loc><priority>${m.path === '/' ? '1.0' : '0.8'}</priority></url>`).join('\n')}
</urlset>
`);
fs.writeFileSync(path.join(ROOT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`✓ sitemap.xml, robots.txt — ${cityCount} cities, ${branchCount} branches`);
