/* Builds the website into dist/. Run: node build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANGS, setContent, home, blogIndex, blogPost, forward } from './src/pages.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(ROOT, 'dist');
const json = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { throw new Error(`${path.relative(ROOT, f)} cannot be read: ${e.message}`); } };
const jsons = d => fs.existsSync(d) ? fs.readdirSync(d).filter(f => f.endsWith('.json')).sort() : [];

/* Readable web address from a title, for posts without an English title */
const LETTERS = { ə:'e', ı:'i', ö:'o', ü:'u', ş:'s', ç:'c', ğ:'g', а:'a', б:'b', в:'v', г:'g', д:'d', е:'e', ё:'e', ж:'zh', з:'z', и:'i', й:'y', к:'k', л:'l', м:'m', н:'n', о:'o', п:'p', р:'r', с:'s', т:'t', у:'u', ф:'f', х:'kh', ц:'ts', ч:'ch', ш:'sh', щ:'shch', ъ:'', ы:'y', ь:'', э:'e', ю:'yu', я:'ya' };
const address = s => [...s.toLocaleLowerCase('az').normalize('NFC')].map(c => LETTERS[c] ?? c).join('').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70).replace(/-+$/, '');

export function build() {
  /* Texts */
  const content = { en:{}, az:{}, ru:{} };
  for (const f of jsons(path.join(ROOT, 'content/site'))) { const c = json(path.join(ROOT, 'content/site', f)); for (const l of LANGS) content[l][f.slice(0, -5)] = c[l] || {}; }
  for (const need of ['front', 'about', 'journey', 'projects', 'expertise', 'consulting', 'education', 'contact', 'blog', 'labels', 'drawings']) if (!content.en[need]) throw new Error(`content/site/${need}.json is missing`);
  setContent(content);

  /* Posts: a language counts when it has both a title and a text */
  const full = v => typeof v === 'string' && v.trim() !== '';
  const posts = jsons(path.join(ROOT, 'content/blog')).map(f => { const c = json(path.join(ROOT, 'content/blog', f)), shared = k => LANGS.map(l => c[l]?.[k]).find(v => v !== undefined && v !== null && v !== '');
    return { ...c, id:f.slice(0, -5), slug:f.slice(0, -5), live:LANGS.some(l => c[l]?.published === true), date:String(shared('date') || '').slice(0, 10), cover:shared('cover') || '', langs:LANGS.filter(l => full(c[l]?.title) && full(c[l]?.body)) }; })
    .filter(p => { if (p.live && !p.langs.length) console.warn(`Post "${p.slug}" was skipped: it needs a title and a text in at least one language.`); return p.live && p.langs.length; })
    .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));

  /* The admin gives a post without an English title a random name; make its address readable */
  const taken = new Set(posts.map(p => p.slug));
  for (const p of posts) if (/^[0-9a-f]{12}$/.test(p.id)) { const nice = address(p[p.langs[0]].title); if (nice) { p.slug = taken.has(nice) ? `${nice}-${p.id.slice(0, 4)}` : nice; taken.add(p.slug); } }

  /* Address of the finished site, known when GitHub builds it; used for share previews */
  const site = process.env.SITE_URL ? process.env.SITE_URL.replace(/^http:(?=\/\/(?!localhost|127\.))/, 'https:').replace(/\/*$/, '/') : '';
  const pages = { 'index.html':home({ posts, site }) };
  if (posts.length) for (const lang of LANGS) { const base = (lang === 'en' ? '' : lang + '/') + 'blog/'; pages[base + 'index.html'] = blogIndex({ lang, posts, site }); for (const post of posts) {
    if (post.langs.includes(lang)) pages[`${base}${post.slug}/index.html`] = blogPost({ lang, post, posts, site });
    /* A language without this post, or the random name, leads to the page that exists */
    const to = post.langs.includes(lang) ? lang : post.langs[0], up = lang === 'en' ? '../../' : '../../../';
    for (const name of new Set([post.slug, post.id])) pages[`${base}${name}/index.html`] ??= forward(`${up}${to === 'en' ? '' : to + '/'}blog/${encodeURIComponent(post.slug)}/`);
  } }

  /* Write everything only after all pages were made, so a mistake never leaves half a site */
  fs.rmSync(OUT, { recursive:true, force:true }); fs.cpSync(path.join(ROOT, 'public'), OUT, { recursive:true });
  for (const f in pages) { const to = path.join(OUT, f); fs.mkdirSync(path.dirname(to), { recursive:true }); fs.writeFileSync(to, pages[f]); }
  const cfg = path.join(OUT, 'admin/config.yml'); if (fs.existsSync(cfg)) fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8').replaceAll('{{REPO}}', process.env.GITHUB_REPOSITORY || 'owner/website').replaceAll('{{BRANCH}}', process.env.GITHUB_REF_NAME || 'main').replaceAll('{{BASE}}', site ? new URL(site).pathname.slice(1) : '').replaceAll('{{SITE_URL}}', site || 'http://localhost:4321/'));
  return `Website built. Published posts: ${posts.length}.`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { try { console.log(build()); } catch (e) { console.error('The website was not built. ' + e.message); process.exit(1); } }
