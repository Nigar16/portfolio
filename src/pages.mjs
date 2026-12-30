/* Turns the content files into pages. Texts live in content/, looks live in styles.css. */
import fs from 'node:fs';
import { Marked, Renderer } from './vendor/marked.js';

export const LANGS = ['en', 'az', 'ru'];
const LANG_NAMES = { en:'English', az:'Azərbaycanca', ru:'Русский' }, OG = { en:'en_GB', az:'az_AZ', ru:'ru_RU' };
const src = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' })[c]);
const forScript = v => JSON.stringify(v).replace(/</g, '\\u003c');
const filled = v => typeof v === 'string' ? v.trim() !== '' : v != null;

/* Content: English is the base; a text missing in another language falls back to English */
let C;
export const setContent = c => { C = c; };
const at = (lang, path) => path.split('.').reduce((o, k) => o?.[k], C[lang]);
const get = (path, lang = 'en') => { const v = at(lang, path); if (filled(v)) return v; const e = at('en', path); if (filled(e)) return e; for (const l of LANGS) if (filled(at(l, path))) return at(l, path); return ''; };
const has = path => filled(get(path));
const list = path => { const v = at('en', path); return Array.isArray(v) ? v.map((_, i) => `${path}.${i}`) : []; };

/* Links typed in the admin: a web address, an email, a file in uploads, or #section */
const href = (v, up = '') => { v = String(v).trim(); if (/^(https?:|mailto:|#)/i.test(v)) return v; if (v.startsWith('/')) return up + v.slice(1); if (v.includes('@') && !v.includes('/')) return 'mailto:' + v; return /^[\w-]+(\.[\w-]+)+/.test(v) ? 'https://' + v : v; };
const out = v => /^https?:/i.test(v) ? ' target="_blank" rel="noopener"' : '';
const date = (d, lang) => { const [y, m, day] = String(d).slice(0, 10).split('-').map(Number); if (!y || !m || !day) return ''; return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang, { day:'numeric', month:'long', year:'numeric', timeZone:'UTC' }).format(Date.UTC(y, m - 1, day)).replace(/\s*г\.$/, ''); };

const FONT = 'https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,400..700&display=swap';
function head({ lang, title, text, up, url, site, type = 'website', image, alternates = [], extra = '' }) {
  const pic = image || 'share.jpg', picUrl = site ? site + pic : up + pic;
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(text)}">
<meta name="author" content="${esc(get('front.name', lang))}">
<meta name="theme-color" content="#FFFFFF">
<meta property="og:type" content="${type}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(text)}">
<meta property="og:image" content="${esc(picUrl)}">${image ? '' : `
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">`}
<meta property="og:locale" content="${OG[lang]}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(text)}">
<meta name="twitter:image" content="${esc(picUrl)}">${site ? `
<meta property="og:url" content="${esc(site + url)}">
<link rel="canonical" href="${esc(site + url)}">${alternates.map(([l, u]) => `
<link rel="alternate" hreflang="${l}" href="${esc(site + u)}">`).join('')}` : ''}
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpath d='M16 2l14 14-14 14L2 16z' fill='%23CE2220'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONT}">
<style>
${src('./styles.css')}</style>
${extra}</head>
<body>
`;
}

const SECTIONS = ['about', 'journey', 'projects', 'expertise', 'consulting', 'education'];

/* ---------- Home page: all three languages in one page, switched in place ---------- */
export function home({ posts, site }) {
  const used = new Set();
  const x = path => { used.add(path); return ` data-t="${path}">${esc(get(path))}`; };
  const attr = (a, path) => { used.add(path); return ` ${a}="${esc(get(path))}" data-ta="${a}:${path}"`; };
  const opt = (path, f) => has(path) ? f(path) : '';
  const mail = esc(get('contact.email')), cv = has('contact.cv') ? esc(href(get('contact.cv'))) : '';
  const cvLink = (cls = 'btn') => cv ? `<a class="${cls}" data-magnet data-cv href="${cv}" download${x('labels.cv_button')}</a>` : '';
  const blogOn = posts.length > 0;
  const nav = [...SECTIONS.map(s => `<a href="#${s}"${x('labels.' + s)}</a>`), blogOn ? `<a href="blog/" data-blog${x('blog.title')}</a>` : '', `<a href="#contact"${x('labels.contact')}</a>`].filter(Boolean);
  const link = (base, cls = 'link') => has(base + '.link') && has(base + '.link_label') ? `<a class="${cls}" href="${esc(href(get(base + '.link')))}"${out(href(get(base + '.link')))}${x(base + '.link_label')}</a>` : '';
  const jobs = list('journey.jobs'), items = list('projects.items');

  /* Skill map: which skill belongs to which piece of work */
  const skills = list('expertise.skills'), works = list('expertise.works');
  const byName = new Map(skills.map((p, i) => [at('en', p + '.name')?.trim(), i])), lost = [];
  const map = { a:[], b:[], works:{} };
  skills.forEach((p, i) => map[at('en', p + '.side') === 'right' ? 'b' : 'a'].push(i));
  works.forEach((p, i) => { map.works[i] = (at('en', p + '.skills') || []).map(n => { const s = byName.get(String(n).trim()); if (s === undefined) lost.push(`"${n}" in "${get(p + '.name')}"`); return s; }).filter(s => s !== undefined); });
  if (lost.length) console.warn('Skill map: these skills are not in the skills list, so they were left out: ' + lost.join('; '));

  const drawings = new Set(['stories', 'wallet', 'tree', 'series']);
  const caseHtml = (p, i) => {
    const pic = has(p + '.picture'), draw = !pic && drawings.has(get(p + '.drawing')), anchor = has(p + '.short_name') ? ` id="${esc(get(p + '.short_name').trim())}"` : '';
    const row = (label, body, turn) => `<div${turn ? ' data-turn' : ''}><dt${x('projects.' + label)}</dt>${body}</div>`;
    const parts = [
      opt(p + '.problem', q => row('problem_label', `<dd${x(q)}</dd>`)),
      opt(p + '.role', q => row('role_label', `<dd${x(q)}</dd>`)),
      opt(p + '.approach', q => row('approach_label', `<dd${x(q)}</dd>`, true)),
      has(p + '.result') || has(p + '.number') ? row('result_label', `<dd>${opt(p + '.number', q => `<strong class="big"${x(q)}</strong>`)}${opt(p + '.number_text', q => `<span class="big__of"${x(q)}</span>`)}${opt(p + '.result', q => `<span${x(q)}</span>`)}</dd>`) : '',
    ].filter(Boolean).join('\n        ');
    return `
  <article class="case"${anchor} tabindex="-1" aria-labelledby="case-${i}">
    <header><h3 id="case-${i}"${x(p + '.title')}</h3>${opt(p + '.subtitle', q => `<p class="case__meta"${x(q)}</p>`)}</header>
    <div class="case__grid${pic || draw ? '' : ' case__grid--text'}">
      <dl class="case__story">
        ${parts}
      </dl>${draw ? `
      <figure class="fig" data-fig="${esc(get(p + '.drawing'))}"></figure>` : pic ? `
      <figure class="pic"><img src="${esc(href(get(p + '.picture')))}"${has(p + '.picture_text') ? attr('alt', p + '.picture_text') : ' alt=""'} loading="lazy"></figure>` : ''}
    </div>
  </article>`;
  };

  const latest = lang => posts.slice().map(p => ({ p, l:p.langs.includes(lang) ? lang : p.langs[0] })).slice(0, 3).map(({ p, l }) => { const t = p[l];
    return `<li><p class="deg__when"><time datetime="${p.date}">${esc(date(p.date, lang))}</time>${l === lang ? '' : `<br>${esc(get('blog.in_' + l, lang))}`}</p><div${l === lang ? '' : ` lang="${l}"`}><h3><a href="${l === 'en' ? '' : l + '/'}blog/${encodeURIComponent(p.slug)}/">${esc(t.title)}</a></h3>${t.summary ? `<p>${esc(t.summary)}</p>` : ''}</div></li>`; }).join('\n        ');

  const page = `<a class="skip" href="#main"${x('labels.skip')}</a>

<header class="bar" id="bar">
  <a class="bar__name" href="#top"${x('front.name')}</a>
  <nav class="bar__nav"${attr('aria-label', 'labels.sections')}>
    ${nav.join('\n    ')}
  </nav>
  <div class="lang" role="group"${attr('aria-label', 'labels.language')}>
    ${LANGS.map((l, i) => `<button type="button" data-lang="${l}" lang="${l}" aria-label="${LANG_NAMES[l]}" aria-pressed="${!i}">${l.toUpperCase()}</button>`).join('\n    ')}
  </div>
  <button type="button" class="bar__menu" id="menuOpen" aria-haspopup="dialog"${x('labels.menu')}</button>
  <span class="progress" id="progress" aria-hidden="true"></span>
</header>

<dialog class="menu" id="menu"${attr('aria-label', 'labels.menu')}>
  <button type="button" class="menu__close" id="menuClose"${x('labels.close')}</button>
  <nav${attr('aria-label', 'labels.sections')}>
    ${nav.join('\n    ')}
  </nav>
</dialog>

<div class="cursor" id="cursor" aria-hidden="true"></div>

<main id="main" tabindex="-1">

<!-- 1. Hero -->
<section class="hero" id="top" tabindex="-1">
  <div class="hero__text">
    <div>
      <p class="hero__role"${x('front.role')}</p>
      <h1 class="hero__name" id="name"${x('front.name')}</h1>
    </div>
    <div>
      <p class="hero__line"${x('front.line')}</p>
      <p class="hero__proof">${['front.proof1', 'front.proof2'].filter(has).map(q => `<span${x(q)}</span>`).join(' ')}</p>
      <div class="actions">
        <a class="btn btn--fill" data-magnet href="mailto:${mail}"${x('labels.email_button')}</a>
        ${cvLink()}
      </div>
    </div>
  </div>
  <div class="hero__board" id="board">
    <canvas class="hero__canvas" id="scene" aria-hidden="true"></canvas>
    <svg class="hero__still" id="still" aria-hidden="true" focusable="false"></svg>
    <div class="hero__stage" id="stage"></div>
    <div class="hero__labels" id="labels" aria-hidden="true"></div>
    <p class="hero__cue" id="cue" aria-hidden="true"><span${x('drawings.start')}</span><span${x('drawings.end')}</span></p>
    <p class="sr"${x('drawings.alt_process')}</p>
  </div>
</section>

<!-- 2. About -->
<section class="about sec" id="about" tabindex="-1" aria-labelledby="about-h">
  <div class="about__grid">
    <h2 class="h" id="about-h" data-resolve${x('about.title')}</h2>
    <div class="about__text">
      ${['about.text1', 'about.text2', 'about.text3'].filter(has).map(q => `<p${x(q)}</p>`).join('\n      ')}
    </div>
  </div>
</section>

<!-- 3. Career journey -->
<section class="journey" id="journey" tabindex="-1" aria-labelledby="journey-h">
  <div class="journey__track" id="track">
    <div class="journey__intro">
      <h2 class="h" id="journey-h" data-resolve${x('journey.title')}</h2>
      ${opt('journey.text', q => `<p${x(q)}</p>`)}
    </div>
    <svg class="jline" id="journeyLine" aria-hidden="true" focusable="false"><path/><path class="fill"/><g></g></svg>
    <ol class="journey__stops${jobs.length > 4 ? ' is-long' : jobs.length === 4 ? ' is-four' : ''}" style="--n:${Math.max(2, jobs.length)}">${jobs.map(p => `
      <li class="stop">
        <p class="stop__date"${x(p + '.date')}</p>
        <div class="stop__body">
          <h3${x(p + '.role')}</h3>
          <p class="stop__org"${x(p + '.place')}</p>
          <p${x(p + '.text')}</p>
          <dl class="io">
            ${opt(p + '.came_in', q => `<div><dt${x('journey.in_label')}</dt><dd${x(q)}</dd></div>`)}
            ${opt(p + '.delivered', q => `<div><dt${x('journey.out_label')}</dt><dd${x(q)}</dd></div>`)}
          </dl>
        </div>
      </li>`).join('')}
    </ol>
  </div>
</section>

<!-- 4. Selected projects -->
<section class="projects sec" id="projects" tabindex="-1" aria-labelledby="projects-h">
  <div class="sec__head">
    <h2 class="h" id="projects-h" data-resolve${x('projects.title')}</h2>
    ${opt('projects.text', q => `<p${x(q)}</p>`)}
  </div>
${items.map(caseHtml).join('\n')}
</section>

<!-- 5. Expertise -->
<section class="expertise sec" id="expertise" tabindex="-1" aria-labelledby="expertise-h">
  <div class="sec__head">
    <h2 class="h" id="expertise-h" data-resolve${x('expertise.title')}</h2>
    ${opt('expertise.text', q => `<p${x(q)}</p>`)}
  </div>
  <div class="map" id="map">
    <svg class="map__lines" aria-hidden="true" focusable="false"></svg>
    <ul class="map__col map__col--a" data-col="a"></ul>
    <ul class="map__col map__col--w" data-col="w"></ul>
    <ul class="map__col map__col--b" data-col="b"></ul>
  </div>
  <p class="map__say" id="mapSay" aria-live="polite"></p>
  ${opt('expertise.also_text', q => `<div class="also">
    <h3${x('expertise.also_title')}</h3>
    <p${x(q)}</p>
  </div>`)}
</section>

<!-- 6. Consulting, research and any block added in the admin -->
<section class="work sec" id="consulting" tabindex="-1" aria-labelledby="consulting-h">
  <h2 class="h sec__one" id="consulting-h" data-resolve${x('consulting.title')}</h2>
  <div class="work__grid" id="workGrid">${list('consulting.blocks').map(b => `
    <div class="work__block">
      <h3${x(b + '.title')}</h3>
      <ul class="rows">${list(b + '.items').map(p => `
        <li><h4${x(p + '.title')}</h4><p>${opt(p + '.text', q => `<span${x(q)}</span>`)} ${link(p)}</p></li>`).join('')}
      </ul>
    </div>`).join('')}
  </div>
</section>

<!-- 7. Education, certificates, languages -->
<section class="edu sec" id="education" tabindex="-1" aria-labelledby="education-h">
  <h2 class="h sec__one" id="education-h" data-resolve${x('education.title')}</h2>
  <div class="edu__grid">
    <ul class="deg">${list('education.items').map(p => `
      <li><p class="deg__when"${x(p + '.date')}</p><div><h3${x(p + '.title')}</h3><p${x(p + '.place')}</p></div>${has(p + '.note') || link(p) ? `<p class="deg__mark">${opt(p + '.note', q => `<span${x(q)}</span>`)} ${link(p)}</p>` : ''}</li>`).join('')}
    </ul>
    <div class="tongues">
      <h3 class="tongues__h"${x('education.languages_title')}</h3>
      <ul>${list('education.languages').map(p => `
        <li><span${has(p + '.code') ? ` lang="${esc(get(p + '.code'))}"` : ''}>${esc(get(p + '.name'))}</span> <small${x(p + '.level')}</small></li>`).join('')}
      </ul>
    </div>
  </div>
</section>
${blogOn ? `
<!-- Latest posts: appears by itself once a post is published -->
<section class="posts sec" id="posts" tabindex="-1" aria-labelledby="posts-h">
  <h2 class="h sec__one" id="posts-h" data-resolve${x('blog.latest')}</h2>
  ${LANGS.map((l, i) => `<ul class="deg" data-only="${l}"${i ? ' hidden' : ''}>
        ${latest(l)}
  </ul>`).join('\n  ')}
  <p class="posts__all"><a class="link" href="blog/" data-blog${x('blog.all')}</a></p>
</section>
` : ''}
<!-- 8. Contact -->
<section class="contact sec" id="contact" tabindex="-1" aria-labelledby="contact-h">
  <div class="contact__grid">
    <h2 class="h" id="contact-h" data-resolve${x('contact.title')}</h2>
    <div>
      <p class="contact__p"${x('contact.text')}</p>
      <div class="actions">
        <a class="btn btn--fill" data-magnet href="mailto:${mail}"${x('labels.email_button')}</a>
        ${cvLink()}
      </div>
    </div>
  </div>
</section>
</main>

<!-- Footer -->
<footer class="foot">
  <div class="foot__grid">
    <div class="foot__me">
      <p class="foot__name"${x('front.name')}</p>
      <p${x('front.role')}</p>
      ${opt('front.proof1', q => `<p${x(q)}</p>`)}
    </div>
    <nav aria-labelledby="foot-nav">
      <p class="foot__h" id="foot-nav"${x('labels.on_this_page')}</p>
      <ul class="foot__links">
        ${nav.slice(0, -1).map(a => `<li>${a}</li>`).join('\n        ')}
      </ul>
    </nav>
    <div>
      <p class="foot__h"${x('labels.contact')}</p>
      <ul>
        <li class="foot__mail"><a href="mailto:${mail}">${mail}</a><button type="button" id="copyMail"${attr('aria-label', 'labels.copy_email')}${x('labels.copy')}</button></li>
        ${opt('contact.linkedin', q => `<li><a href="${esc(href(get(q)))}" target="_blank" rel="noopener">LinkedIn</a></li>`)}
      </ul>
      <p class="sr" id="copySay" aria-live="polite"></p>
    </div>
  </div>
  <div class="foot__end">
    <p>© <span id="year">${new Date().getFullYear()}</span> <span${x('front.name')}</span></p>
    <a href="#top"${x('labels.back_to_top')}</a>
  </div>
</footer>
`;

  /* Texts the script needs: every translation, plus English for what is drawn by the script */
  const drawn = ['front.search_title', 'front.search_text', ...Object.keys(C.en.drawings).map(k => 'drawings.' + k), ...['copied', 'copy_failed', 'email_copied', 'email_copy_failed', 'map_empty', 'map_used', 'map_skills'].map(k => 'labels.' + k), ...[...skills, ...works].map(p => p + '.name')];
  const TEXT = { en:Object.fromEntries(drawn.map(k => [k, get(k)])) };
  for (const l of ['az', 'ru']) TEXT[l] = Object.fromEntries([...new Set([...used, ...drawn])].filter(k => filled(at(l, k)) && at(l, k) !== get(k)).map(k => [k, at(l, k)]));

  const name = get('front.name'), person = { '@context':'https://schema.org', '@type':'Person', name, jobTitle:get('front.role'), email:'mailto:' + get('contact.email'), sameAs:[get('contact.linkedin')].filter(Boolean).map(v => href(v)), knowsLanguage:list('education.languages').map(p => get(p + '.code')).filter(Boolean), ...(site ? { url:site } : {}) };
  return head({ lang:'en', title:get('front.search_title'), text:get('front.search_text'), up:'', url:'', site, type:'profile', extra:`<script type="application/ld+json">${forScript(person)}</script>
${src('./libraries.html')}` }) + page + `<script type="module">
const TEXT = ${forScript(TEXT)};
const MAP = ${forScript(map)};
${src('./home.js')}</script>
</body>
</html>
`;
}

/* ---------- Blog: one page per post and language ---------- */
function blogFrame({ lang, up, title, text, url, site, type, image, alternates, langLinks, current, main, extra }) {
  const g = p => esc(get(p, lang)), homeUrl = `${up}?lang=${lang}`, blogUrl = `${up}${lang === 'en' ? '' : lang + '/'}blog/`;
  const nav = [...SECTIONS.map(s => `<a href="${homeUrl}#${s}">${g('labels.' + s)}</a>`), `<a href="${blogUrl}" aria-current="${current}">${g('blog.title')}</a>`, `<a href="${homeUrl}#contact">${g('labels.contact')}</a>`];
  const mail = g('contact.email');
  return head({ lang, title, text, up, url, site, type, image, alternates, extra }) + `<a class="skip" href="#main">${g('labels.skip')}</a>

<header class="bar" id="bar">
  <a class="bar__name" href="${homeUrl}">${g('front.name')}</a>
  <nav class="bar__nav" aria-label="${g('labels.sections')}">
    ${nav.join('\n    ')}
  </nav>
  <nav class="lang" aria-label="${g('labels.language')}">
    ${LANGS.map(l => `<a href="${up}${langLinks[l]}" data-lang="${l}" lang="${l}" hreflang="${l}" aria-label="${LANG_NAMES[l]}"${l === lang ? ' aria-current="true"' : ''}>${l.toUpperCase()}</a>`).join('\n    ')}
  </nav>
  <button type="button" class="bar__menu" id="menuOpen" aria-haspopup="dialog">${g('labels.menu')}</button>
  <span class="progress" id="progress" aria-hidden="true"></span>
</header>

<dialog class="menu" id="menu" aria-label="${g('labels.menu')}">
  <button type="button" class="menu__close" id="menuClose">${g('labels.close')}</button>
  <nav aria-label="${g('labels.sections')}">
    ${nav.join('\n    ')}
  </nav>
</dialog>

<main id="main" class="blog" tabindex="-1">
${main}
</main>

<footer class="foot">
  <div class="foot__grid">
    <div class="foot__me">
      <p class="foot__name">${g('front.name')}</p>
      <p>${g('front.role')}</p>
      <p>${g('front.proof1')}</p>
    </div>
    <nav aria-labelledby="foot-nav">
      <p class="foot__h" id="foot-nav">${g('labels.sections')}</p>
      <ul class="foot__links">
        ${nav.slice(0, -1).map(a => `<li>${a}</li>`).join('\n        ')}
      </ul>
    </nav>
    <div>
      <p class="foot__h">${g('labels.contact')}</p>
      <ul>
        <li><a href="mailto:${mail}">${mail}</a></li>
        ${has('contact.linkedin') ? `<li><a href="${esc(href(get('contact.linkedin')))}" target="_blank" rel="noopener">LinkedIn</a></li>` : ''}
      </ul>
    </div>
  </div>
  <div class="foot__end">
    <p>© <span id="year">${new Date().getFullYear()}</span> ${g('front.name')}</p>
    <a href="#main" id="up">${g('labels.back_to_top')}</a>
  </div>
</footer>
<script>
${src('./blog.js')}</script>
</body>
</html>
`;
}

const blogPath = lang => (lang === 'en' ? '' : lang + '/') + 'blog/';

export function blogIndex({ lang, posts, site }) {
  const up = lang === 'en' ? '../' : '../../', g = p => esc(get(p, lang)), name = get('front.name', lang);
  const rows = posts.map(p => { const l = p.langs.includes(lang) ? lang : p.langs[0], t = p[l]; return `
    <li>
      <p class="deg__when"><time datetime="${p.date}">${esc(date(p.date, lang))}</time>${l === lang ? '' : `<br>${g('blog.in_' + l)}`}</p>
      <div${l === lang ? '' : ` lang="${l}"`}><h2><a href="${up}${blogPath(l)}${encodeURIComponent(p.slug)}/">${esc(t.title)}</a></h2>${t.summary ? `<p>${esc(t.summary)}</p>` : ''}</div>
    </li>`; }).join('');
  return blogFrame({ lang, up, site, url:blogPath(lang), title:`${get('blog.title', lang)}, ${name}`, text:get('blog.text', lang) || get('front.search_text', lang), current:'page',
    alternates:LANGS.map(l => [l, blogPath(l)]), langLinks:Object.fromEntries(LANGS.map(l => [l, blogPath(l)])),
    main:`<header class="blog__head">
  <h1 class="h">${g('blog.title')}</h1>
  ${has('blog.text') ? `<p>${g('blog.text')}</p>` : ''}
</header>
<ul class="deg blog__list">${rows}
</ul>` });
}

function markdown(text, up) {
  const base = Renderer.prototype;
  const renderer = {
    heading(t) { const d = Math.min(4, Math.max(2, t.depth)); return `<h${d}>${this.parser.parseInline(t.tokens)}</h${d}>\n`; },
    link(t) { const u = href(t.href, up); return `<a href="${esc(u)}"${t.title ? ` title="${esc(t.title)}"` : ''}${out(u)}>${this.parser.parseInline(t.tokens)}</a>`; },
    image(t) { return `<img src="${esc(href(t.href, up))}" alt="${esc(t.text)}"${t.title ? ` title="${esc(t.title)}"` : ''} loading="lazy">`; },
    table(t) { return `<div class="table" tabindex="0">${base.table.call(this, t)}</div>`; },
  };
  return new Marked({ gfm:true, renderer }).parse(text);
}

export function blogPost({ lang, post, posts, site }) {
  const t = post[lang], up = lang === 'en' ? '../../' : '../../../', g = p => esc(get(p, lang)), url = l => `${blogPath(l)}${encodeURIComponent(post.slug)}/`;
  const here = posts.filter(p => p.langs.includes(lang)), next = here[here.indexOf(post) + 1] || here[here.indexOf(post) - 1];
  const cover = filled(post.cover) ? post.cover.trim() : '';
  const text = t.summary || t.body.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[#*_>`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 155);
  const article = { '@context':'https://schema.org', '@type':'BlogPosting', headline:t.title, datePublished:post.date, inLanguage:lang, author:{ '@type':'Person', name:get('front.name', lang) }, ...(site ? { url:site + url(lang) } : {}) };
  return blogFrame({ lang, up, site, url:url(lang), type:'article', title:`${t.title}, ${get('front.name', lang)}`, text, current:'true', image:cover.startsWith('/') ? cover.slice(1) : '',
    alternates:post.langs.map(l => [l, url(l)]), langLinks:Object.fromEntries(LANGS.map(l => [l, post.langs.includes(l) ? url(l) : blogPath(l)])),
    extra:`<script type="application/ld+json">${forScript(article)}</script>\n`,
    main:`<article class="post">
  <header class="post__head">
    <p class="post__meta"><a class="link" href="${up}${blogPath(lang)}">${g('blog.all')}</a><time datetime="${post.date}">${esc(date(post.date, lang))}</time></p>
    <div>
      <h1 class="post__title">${esc(t.title)}</h1>
      ${t.summary ? `<p class="post__sum">${esc(t.summary)}</p>` : ''}
    </div>
  </header>
  ${cover ? `<img class="post__cover" src="${esc(href(cover, up))}" alt="${esc(t.cover_text || '')}">` : ''}
  <div class="post__body">
${markdown(t.body, up)}  </div>
</article>
${next ? `<nav class="post__next" aria-label="${g('blog.title')}"><p>${esc(date(next.date, lang))}</p><a href="${up}${blogPath(lang)}${encodeURIComponent(next.slug)}/">${esc(next[lang].title)}</a></nav>` : ''}` });
}

export const forward = to => `<!DOCTYPE html>\n<html lang="en">\n<head><meta charset="utf-8"><title>Moved</title><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=${esc(to)}"></head>\n<body><a href="${esc(to)}">${esc(to)}</a></body>\n</html>\n`;
