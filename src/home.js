const $ = (s, r=document) => r.querySelector(s), $$ = (s, r=document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const G = window.gsap, ST = window.ScrollTrigger, Split = window.SplitText;
const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
const mqFine = matchMedia('(hover: hover) and (pointer: fine)');
const still = () => mqReduce.matches || !G || !ST;
if (G && ST) G.registerPlugin(...[ST, Split].filter(Boolean));

const clamp = (v, a=0, b=1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const seeded = s => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
const NS = 'http://www.w3.org/2000/svg';
const svg = (n, a={}, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (p) p.append(e); return e; };
const html = (n, c, p) => { const e = document.createElement(n); if (c) e.className = c; if (p) p.append(e); return e; };

/* ---------- Language ---------- */
$$('[data-t]').forEach(e => { TEXT.en[e.dataset.t] ??= e.textContent.trim(); });
$$('[data-ta]').forEach(e => { const [a, k] = e.dataset.ta.split(':'); TEXT.en[k] ??= e.getAttribute(a); });
let lang = 'en';
const t = k => TEXT[lang][k] ?? TEXT.en[k] ?? k;
const onLang = [];
function setLang(l, remember) {
  if (!TEXT[l]) l = 'en';
  lang = l; root.lang = l;
  unresolve();
  $$('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
  $$('[data-ta]').forEach(e => { const [a, k] = e.dataset.ta.split(':'); e.setAttribute(a, t(k)); });
  $$('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === l));
  document.title = t('front.search_title');
  $('meta[name=description]').content = t('front.search_text');
  $$('[data-only]').forEach(e => { e.hidden = e.dataset.only !== l; });
  $$('[data-blog]').forEach(a => a.setAttribute('href', (l === 'en' ? '' : l + '/') + 'blog/'));
  onLang.forEach(f => f());
  if (remember) {
    try { localStorage.setItem('lang', l); } catch {}
    try { const u = new URL(location.href); l === 'en' ? u.searchParams.delete('lang') : u.searchParams.set('lang', l); history.replaceState(null, '', u); } catch {}
  }
}
$$('[data-lang]').forEach(b => b.addEventListener('click', () => { setLang(b.dataset.lang, true); document.fonts.ready.then(() => { resolveHeadings(); ST?.refresh(); }); }));

/* ---------- Headings: words rise into line ---------- */
let resolves = [];
function unresolve() { resolves.forEach(r => { r.tween?.scrollTrigger?.kill(); r.tween?.kill(); r.split?.revert(); }); resolves = []; }
function resolveHeadings() {
  if (still() || !Split) return;
  $$('[data-resolve]').forEach(el => {
    if (el.dataset.settled) return;
    const r = { el, split:Split.create(el, { type:'words', wordsClass:'wd' }) };
    r.tween = G.from(r.split.words, { y:'.45em', opacity:.12, duration:.7, ease:'power3.out', stagger:.035, scrollTrigger:{ trigger:el, start:'top 86%', once:true },
      onComplete() { r.split.revert(); el.dataset.settled = 1; r.split = null; } });
    resolves.push(r);
  });
}

/* ---------- The process model: one source for the 3D scene and the static fallback ---------- */
const hero = $('.hero'), board = $('#board'), stage = $('#stage'), labelBox = $('#labels');
const DEPTH = .55;
const isTall = () => innerWidth < 700 || stage.clientWidth / Math.max(1, stage.clientHeight) < 1.45;
/* On upright screens the rows spread out to use the height they have */
const rowGap = () => isTall() ? +clamp((6.7 / (stage.clientWidth / Math.max(1, stage.clientHeight)) - 1.7) / 2, 2.05, 2.8).toFixed(1) : 0;
function processModel(tall, gap) {
  const shapes = [], labels = [];
  const add = (pts, closed, face, acc, ord) => shapes.push({ pts:closed ? [...pts, pts[0]] : pts, closed, face, acc, ord });
  const circle = (x, y, r, acc, ord) => add(Array.from({ length:40 }, (_, i) => [x + r * Math.cos(i / 40 * 6.28318), y + r * Math.sin(i / 40 * 6.28318)]), true, true, acc, ord);
  const task = (x, y, w, h, ord) => { const r = .22, P = []; [[1,1,0],[-1,1,1],[-1,-1,2],[1,-1,3]].forEach(([a, b, q]) => { for (let i = 0; i <= 6; i++) { const g = (q + i / 6) * Math.PI / 2; P.push([x + a * (w / 2 - r) + r * Math.cos(g), y + b * (h / 2 - r) + r * Math.sin(g)]); } }); add(P, true, true, 0, ord); };
  const gate = (x, y, s, ord) => add([[x, y + s], [x + s, y], [x, y - s], [x - s, y]], true, true, 1, ord);
  const flow = (pts, acc, ord) => { add(pts, false, false, acc, ord); const e = pts.at(-1), b = pts.at(-2), l = Math.hypot(e[0] - b[0], e[1] - b[1]), dx = (e[0] - b[0]) / l, dy = (e[1] - b[1]) / l, s = .17;
    add([[e[0] - dx * s - dy * s * .85, e[1] - dy * s + dx * s * .85], e, [e[0] - dx * s + dy * s * .85, e[1] - dy * s - dx * s * .85]], false, false, acc, ord + .02); };
  const label = (key, x, y, ord, kind='task') => labels.push({ key, x, y, ord, kind });
  let route, box;
  if (!tall) {
    const w = 2.5, h = 1.8, g = .6, X = []; let x = 0;
    circle(.3, 0, .3, 0, 0); x = .6;
    [['drawings.listen', w, .1], ['drawings.model', w, .3], ['drawings.clear', 2.2, .48], ['drawings.specify', w, .72], ['drawings.check', w, .88]].forEach(([k, ww, ord], i) => { flow([[x + .07, 0], [x + g - .07, 0]], 0, Math.max(.04, ord - .08)); x += g; X.push(x + ww / 2); k === 'drawings.clear' ? gate(x + ww / 2, 0, 1.1, ord) : task(x + ww / 2, 0, ww, h, ord); label(k, x + ww / 2, 0, ord, k === 'drawings.clear' ? 'gate' : 'task'); x += ww; });
    flow([[x + .07, 0], [x + g - .07, 0]], 0, .94); circle(x + g + .3, 0, .3, 1, 1); x += g + .6;
    flow([[X[2], 1.17], [X[2], 2], [X[0], 2], [X[0], h / 2 + .07]], 1, .56);
    label('drawings.no', (X[0] + X[2]) / 2, 2.32, .56, 'flow'); label('drawings.yes', X[2] + 1.1 + .3, .42, .62, 'flow');
    route = [[.3, 0], [x - .3, 0]]; box = [0, x, -h / 2, 2.55];
  } else {
    const w = 2.55, h = 1.34, L = -1.6, R = 1.6, S = -3.45, Y = gap;
    circle(S, Y, .2, 0, 0); circle(S, -Y, .2, 1, 1);
    task(L, Y, w, h, .1); task(R, Y, w, h, .3); gate(R, 0, .82, .48); task(R, -Y, w, h, .72); task(L, -Y, w, h, .88);
    flow([[S + .26, Y], [L - w / 2 - .06, Y]], 0, .05); flow([[L + w / 2 + .06, Y], [R - w / 2 - .06, Y]], 0, .2); flow([[R, Y - h / 2 - .06], [R, .88]], 0, .4); flow([[R, -.88], [R, -Y + h / 2 + .06]], 0, .62); flow([[R - w / 2 - .06, -Y], [L + w / 2 + .06, -Y]], 0, .8); flow([[L - w / 2 - .06, -Y], [S + .26, -Y]], 0, .95);
    flow([[R - .88, 0], [L, 0], [L, Y - h / 2 - .06]], 1, .56);
    label('drawings.listen', L, Y, .1); label('drawings.model', R, Y, .3); label('drawings.clear', R, 0, .48, 'gate'); label('drawings.specify', R, -Y, .72); label('drawings.check', L, -Y, .88);
    label('drawings.no', -.5, -.3, .56, 'flow'); label('drawings.yes', R + .5, -(.82 + Y - h / 2) / 2, .62, 'flow');
    route = [[S, Y], [R, Y], [R, -Y], [S, -Y]]; box = [S - .2, R + w / 2, -Y - h / 2, Y + h / 2];
  }
  const cx = (box[0] + box[1]) / 2, cy = (box[2] + box[3]) / 2, move = p => [p[0] - cx, p[1] - cy];
  shapes.forEach(s => { s.pts = s.pts.map(move); }); labels.forEach(l => { l.x -= cx; l.y -= cy; });
  return { shapes, labels, route:route.map(move), w:box[1] - box[0], h:box[3] - box[2] };
}
let model, unit = 60, nodeEls = [];
function measureStage() {
  const w = stage.clientWidth, h = stage.clientHeight;
  unit = Math.min(w / (model.w + (isTall() ? .4 : .1)), h / (model.h + .1), 96);
  return { cx:stage.offsetLeft + w / 2, cy:stage.offsetTop + h / 2, w, h };
}
function buildLabels() {
  labelBox.textContent = '';
  nodeEls = model.labels.map(l => { const n = html('div', 'node' + (l.kind !== 'task' ? ' node--' + l.kind : ''), labelBox); html('b', '', n).textContent = t(l.key); if (l.kind === 'task' && unit * 2.5 > 150) html('small', '', n).textContent = t(l.key + '_note');
    const flowing = l.kind === 'flow', room = unit * { task:2.16, gate:isTall() ? 1.08 : 1.3, flow:3 }[l.kind]; let size = clamp(unit * (flowing ? .24 : .34), 13, flowing ? 17 : 25); n.style.fontSize = size + 'px'; if (n.offsetWidth > room) n.style.fontSize = Math.max(11, size * room / n.offsetWidth) + 'px'; return n; });
}
/* The name stays on one line in every language and font */
function fitName() { const n = $('#name'); n.style.fontSize = ''; const k = n.clientWidth / n.scrollWidth; if (k < 1) n.style.fontSize = (parseFloat(getComputedStyle(n).fontSize) * k * .985).toFixed(1) + 'px'; }
const polyline = (pts, at, closed) => pts.map((p, i) => (i ? 'L' : 'M') + at(p).map(v => v.toFixed(1)).join(' ')).join('') + (closed ? 'Z' : '');
function drawStill() {
  model = processModel(isTall(), rowGap());
  const { cx, cy } = measureStage(), box = $('#still'), at = p => [cx + p[0] * unit, cy - p[1] * unit];
  box.textContent = '';
  model.shapes.forEach(s => { const d = polyline(s.pts, at, s.closed); if (s.face) svg('path', { d, class:'face' }, box); svg('path', { d, class:'edge' + (s.acc ? ' a' : '') }, box); });
  buildLabels();
  model.labels.forEach((l, i) => { const [x, y] = at([l.x, l.y]); Object.assign(nodeEls[i].style, { opacity:1, transform:`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)` }); });
}

/* ---------- 3D scene: evenly scattered dots that arrange themselves into the process ---------- */
let heroP = 0, live = null;
const css = n => getComputedStyle(root).getPropertyValue(n).trim();
function webgl() { try { const c = document.createElement('canvas'); return !!(window.WebGL2RenderingContext && c.getContext('webgl2')); } catch { return false; } }
async function startScene() {
  if (still() || !webgl()) return false;
  let T; try { T = await import('three'); } catch { return false; }
  const canvas = $('#scene'), small = innerWidth < 700 || !mqFine.matches;
  let R; try { R = new T.WebGLRenderer({ canvas, antialias:true, alpha:true, powerPreference:'high-performance' }); } catch { return false; }
  let dpr = Math.min(devicePixelRatio || 1, 2); R.setPixelRatio(dpr);
  const S = new T.Scene(), cam = new T.PerspectiveCamera(10, 1, 1, 400), DIST = 90; cam.position.z = DIST;
  const g = new T.Group(); g.rotation.order = 'YXZ'; S.add(g);
  const rgb = n => { const h = css(n).slice(1); return new T.Vector3(...[0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255)); };
  const U = { uP:{ value:0 }, uT:{ value:0 }, uIn:{ value:0 }, uK:{ value:new T.Vector3(8, 2, 1.5) }, uM:{ value:new T.Vector3(99, 99, 0) }, uMs:{ value:0 }, uR:{ value:1 }, uPx:{ value:dpr }, uDot:{ value:3.4 }, ink:{ value:rgb('--ink') }, acc:{ value:rgb('--accent') } };
  const dotMat = new T.ShaderMaterial({ uniforms:U, transparent:true, depthWrite:false,
    vertexShader:`
      uniform float uP,uT,uMs,uR,uPx,uDot; uniform vec3 uK,uM; attribute vec3 aFrom; attribute vec2 aInfo; attribute vec3 aLook; varying float vA,vC;
      void main(){
        float d=aInfo.x*.56+aInfo.y*.08, p=smoothstep(d,d+.36,uP);
        vec3 a=aFrom*uK; a.z+=sin(uT*.5+aFrom.x*3.2+aFrom.y*1.6)*uK.z*.5;
        vec3 q=mix(a,position,p); q.z+=sin(p*3.14159)*(.6+aInfo.y*1.6);
        vec2 v=q.xy-uM.xy; float f=exp(-dot(v,v)/(uR*uR))*uMs; q.xy+=normalize(v+1e-4)*f*uR*.4; q.z+=f*uR*.5;
        vC=aLook.x; vA=mix(aLook.z<.99?.3:.3+aInfo.y*.45,aLook.z,p);
        vec4 mv=modelViewMatrix*vec4(q,1.); gl_PointSize=mix(aLook.y,1.,p)*uDot*uPx*(${DIST}./-mv.z); gl_Position=projectionMatrix*mv; }`,
    fragmentShader:`uniform vec3 ink,acc; uniform float uIn; varying float vA,vC; void main(){ float d=length(gl_PointCoord-.5); if(d>.5) discard; gl_FragColor=vec4(mix(ink,acc,vC),vA*uIn*smoothstep(.5,.4,d)); }` });
  const tokMat = new T.ShaderMaterial({ transparent:true, depthWrite:false, depthTest:false, uniforms:{ uA:{ value:0 }, uPx:U.uPx, acc:U.acc },
    vertexShader:`uniform float uPx; void main(){ gl_PointSize=${small ? '8.' : '11.'}*uPx; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`uniform vec3 acc; uniform float uA; void main(){ float d=length(gl_PointCoord-.5); if(d>.5) discard; gl_FragColor=vec4(acc,uA*smoothstep(.5,.42,d)); }` });

  let dots, toks, faces = [], key = '', centre, rect = { left:0, top:0 }, routeLen = [], W = 0, H = 0;
  const TOK = 3;
  /* Points at even distances along a line */
  function spaced(pts, gap, closed) {
    const L = [0]; pts.forEach((p, i) => { if (i) L.push(L[i-1] + Math.hypot(p[0] - pts[i-1][0], p[1] - pts[i-1][1])); });
    const n = Math.max(2, Math.round(L.at(-1) / gap)), out = []; let j = 1;
    for (let i = 0; i < n + (closed ? 0 : 1); i++) { const d = L.at(-1) * i / n; while (j < L.length - 1 && L[j] < d) j++; const f = (d - L[j-1]) / ((L[j] - L[j-1]) || 1); out.push([lerp(pts[j-1][0], pts[j][0], f), lerp(pts[j-1][1], pts[j][1], f)]); }
    return out;
  }
  function build() {
    model = processModel(isTall(), rowGap()); measureStage();
    if (dots) { g.remove(dots, toks, ...faces.map(f => f.mesh)); dots.geometry.dispose(); toks.geometry.dispose(); faces.forEach(f => { f.mesh.geometry.dispose(); f.mesh.material.dispose(); }); }
    const rnd = seeded(97), P = [], gap = Math.max(.085, 5.6 / unit), layers = small ? 4 : 6;
    model.shapes.forEach(s => { const n = s.face ? layers : 1, line = spaced(s.pts, s.pts.length === 3 && !s.closed ? gap * .72 : gap, s.closed);
      for (let k = 0; k < n; k++) { const z = n > 1 ? lerp(-DEPTH / 2, DEPTH / 2, k / (n - 1)) : 0, front = n === 1 || k === n - 1; line.forEach(p => P.push({ p:[p[0], p[1], z], acc:s.acc, ord:s.ord, a:front ? 1 : .2 + .16 * k / n })); } });
    const N = P.length, pos = new Float32Array(N * 3), from = new Float32Array(N * 3), info = new Float32Array(N * 2), look = new Float32Array(N * 3);
    /* The starting field is an even grid with a little play in it, so it is scattered but never clumps */
    const asp = stage.clientWidth / Math.max(1, stage.clientHeight), cols = Math.ceil(Math.sqrt(N * asp)), rows = Math.ceil(N / cols);
    const order = [...Array(N).keys()]; for (let i = N - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    P.forEach((d, i) => { const c = order[i] % cols, r = Math.floor(order[i] / cols), jit = () => (rnd() - .5) * .55; pos.set(d.p, i * 3); from.set([((c + .5 + jit()) / cols) * 2 - 1, ((r + .5 + jit()) / rows) * 2 - 1, rnd() * 2 - 1], i * 3); info.set([d.ord, rnd()], i * 2); look.set([d.acc, .7 + rnd() * .7, d.a], i * 3); });
    const geo = new T.BufferGeometry(); [['position', pos, 3], ['aFrom', from, 3], ['aInfo', info, 2], ['aLook', look, 3]].forEach(([n, a, k]) => geo.setAttribute(n, new T.BufferAttribute(a, k)));
    dots = new T.Points(geo, dotMat); dots.renderOrder = 1;
    const tg = new T.BufferGeometry(); tg.setAttribute('position', new T.BufferAttribute(new Float32Array(TOK * 3), 3)); toks = new T.Points(tg, tokMat); toks.renderOrder = 2;
    faces = model.shapes.filter(s => s.face).map(s => { const mesh = new T.Mesh(new T.ShapeGeometry(new T.Shape(s.pts.slice(0, -1).map(p => new T.Vector2(p[0], p[1])))), new T.MeshBasicMaterial({ color:css('--bg'), transparent:true, opacity:0, side:T.DoubleSide })); mesh.position.z = DEPTH / 2 - .02; mesh.visible = false; return { mesh, ord:s.ord }; });
    dots.frustumCulled = toks.frustumCulled = false; g.add(dots, toks, ...faces.map(f => f.mesh));
    routeLen = [0]; model.route.forEach((p, i) => { if (i) routeLen.push(routeLen[i-1] + Math.hypot(p[0] - model.route[i-1][0], p[1] - model.route[i-1][1])); });
  }
  function resize() {
    W = board.clientWidth; H = board.clientHeight; if (!W || !H) return;
    const k = [isTall(), rowGap(), Math.round(stage.clientWidth / 160), Math.round(stage.clientHeight / 160)].join(); if (k !== key) { key = k; build(); }
    centre = measureStage(); buildLabels();
    R.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix();
    const px = H / (2 * DIST * Math.tan(cam.fov * Math.PI / 360));
    g.scale.setScalar(unit / px); g.position.set((centre.cx - W / 2) / px, -(centre.cy - H / 2) / px, 0);
    U.uK.value.set(centre.w / 2 / unit, centre.h / 2 / unit, 1.1); U.uR.value = (small ? 64 : 104) / unit; U.uDot.value = clamp(unit * .05, 2.5, 3.8);
  }
  const v3 = new T.Vector3(), ray = new T.Vector3(); let mx = 0, my = 0, px = 0, py = 0, aim = 0;
  const point = e => { rect = board.getBoundingClientRect(); const inside = e.clientY > rect.top - 40 && e.clientY < rect.bottom + 40; mx = clamp((e.clientX - rect.left) / W * 2 - 1, -1.2, 1.2); my = clamp(-((e.clientY - rect.top) / H * 2 - 1), -1.2, 1.2); aim = inside ? 1 : 0; };
  addEventListener('pointermove', point, { passive:true }); addEventListener('pointerdown', point, { passive:true });
  document.addEventListener('pointerleave', () => { aim = 0; });
  let shown = 0, last = performance.now(), on = true, slow = 0, frames = 0, busy = 0;
  new IntersectionObserver(([e]) => { on = e.isIntersecting; last = performance.now(); }).observe(board);
  function frame(now) {
    if (!live && frames) return;
    requestAnimationFrame(frame);
    if (!on || document.hidden) return;
    const raw = (now - last) / 1000, dt = Math.min(raw, .05); last = now;
    /* Step the resolution down if this machine cannot keep up */
    if (raw < .4 && ++frames > 20) { busy += raw; if (++slow === 50) { if (busy / 50 > .026 && dpr > 1) { dpr = Math.max(1, dpr * .7); R.setPixelRatio(dpr); R.setSize(W, H, false); U.uPx.value = dpr; } slow = 0; busy = 0; } }
    U.uT.value += dt; U.uIn.value = Math.min(1, U.uIn.value + dt * 2);
    shown += (heroP - shown) * (1 - Math.exp(-dt * 9)); if (Math.abs(heroP - shown) < .0005) shown = heroP; U.uP.value = shown;
    px += (mx - px) * (1 - Math.exp(-dt * 4)); py += (my - py) * (1 - Math.exp(-dt * 4));
    if (!mqFine.matches) aim *= Math.exp(-dt * 1.4);
    U.uMs.value += (aim * (1 - .5 * shown) - U.uMs.value) * (1 - Math.exp(-dt * 5));
    /* The field leans back; the finished process stands level, and only leans with the pointer */
    const loose = 1 - smooth(.1, .95, shown);
    g.rotation.set(.13 - .3 * loose - py * .06, px * .1, 0); g.updateMatrixWorld();
    ray.set(mx, my, .5).unproject(cam).sub(cam.position).normalize(); v3.copy(cam.position).addScaledVector(ray, -cam.position.z / ray.z); g.worldToLocal(v3);
    U.uM.value.lerp(v3, 1 - Math.exp(-dt * 10));
    faces.forEach(f => { const o = smooth(f.ord * .56 + .2, f.ord * .56 + .4, shown); f.mesh.visible = o > .01; f.mesh.material.opacity = o; f.mesh.material.depthWrite = o > .6; });
    const ready = smooth(.93, 1, shown); tokMat.uniforms.uA.value = ready;
    if (ready > 0) { const A = toks.geometry.attributes.position, total = routeLen.at(-1); for (let i = 0; i < TOK; i++) { const d = ((U.uT.value * .05 + i / TOK) % 1) * total; let j = 1; while (j < routeLen.length - 1 && routeLen[j] < d) j++; const f = (d - routeLen[j-1]) / (routeLen[j] - routeLen[j-1]), a = model.route[j-1], b = model.route[j], x = lerp(a[0], b[0], f), y = lerp(a[1], b[1], f); const inside = model.labels.some(l => l.kind !== 'flow' && Math.abs(l.x - x) < (l.kind === 'gate' ? 1.05 : 1.3) && Math.abs(l.y - y) < .85); A.setXYZ(i, x, y, inside ? 999 : 0); } A.needsUpdate = true; }
    model.labels.forEach((l, i) => { const e = nodeEls[i], o = smooth(l.ord * .56 + .3, l.ord * .56 + .44, shown); e.style.opacity = o; if (o > 0) { v3.set(l.x, l.y, l.kind === 'flow' ? 0 : DEPTH / 2).applyMatrix4(g.matrixWorld).project(cam); e.style.transform = `translate(${((v3.x + 1) / 2 * W).toFixed(1)}px,${((1 - v3.y) / 2 * H).toFixed(1)}px) translate(-50%,-50%)`; } });
    R.render(S, cam);
  }
  const recolour = () => { U.ink.value.copy(rgb('--ink')); U.acc.value.copy(rgb('--accent')); faces.forEach(f => f.mesh.material.color.set(css('--bg'))); };
  resize(); hero.classList.add('is-live'); requestAnimationFrame(frame);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); on = false; hero.classList.remove('is-live'); live = null; drawStill(); });
  return { resize, relabel:buildLabels, recolour };
}

/* ---------- Project drawings: as-is to to-be ---------- */
function makeFigure(fig) {
  const kind = fig.dataset.fig, FW = 600, FH = 420, rnd = seeded({ stories:11, wallet:23, tree:35, series:5 }[kind]);
  const s = svg('svg', { viewBox:`0 0 ${FW} ${FH}`, role:'img' }, fig), back = svg('g', {}, s), gl = svg('g', {}, s), gn = svg('g', {}, s);
  const nodes = {}, links = [], texts = [], custom = [];
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const node = (id, type, a, b, o={}) => {
    const e = svg('g', {}, gn), { w=100, h=50, acc } = o, stroke = acc ? 'var(--accent)' : 'var(--ink)', fill = acc ? 'var(--accent)' : 'var(--bg)';
    if (type === 'task') svg('rect', { x:-w/2, y:-h/2, width:w, height:h, rx:12, fill, stroke, 'stroke-width':1.5 }, e);
    if (type === 'card') svg('rect', { x:-w/2, y:-h/2, width:w, height:h, rx:12, fill:'var(--bg)', stroke:'var(--line)', 'stroke-width':1.5 }, e);
    if (type === 'bar') svg('rect', { x:-w/2, y:-h/2, width:w, height:h, rx:h/2, fill:o.fill || 'var(--ink)' }, e);
    if (type === 'tick') svg('path', { d:'M-8 0L-2 6L9 -7', fill:'none', stroke:'var(--ink)', 'stroke-width':3.25, 'stroke-linecap':'round', 'stroke-linejoin':'round' }, e);
    if (type === 'doc') { svg('path', { d:`M${-w/2} ${-h/2}H${w/2-11}L${w/2} ${-h/2+11}V${h/2}H${-w/2}Z`, fill:'var(--bg)', stroke, 'stroke-width':1.5, 'stroke-linejoin':'round' }, e); [-4, 4, 12].forEach((y, i) => svg('path', { d:`M${-w/2+8} ${y}H${w/2-(i === 2 ? 16 : 8)}`, stroke:'var(--line)', 'stroke-width':2 }, e)); }
    if (type === 'folder') svg('path', { d:`M${-w/2} ${h/2}V${-h/2}H${-w/6}L${-w/12} ${-h/2+9}H${w/2}V${h/2}Z`, fill, stroke, 'stroke-width':1.5, 'stroke-linejoin':'round' }, e);
    if (o.key) { const tx = svg('text', { 'text-anchor':'middle', y:7, 'font-size':20 }, e); if (acc) tx.style.fill = 'var(--on-accent)'; texts.push([tx, o.key]); }
    nodes[id] = { e, a, b, d:o.d ?? rnd(), fade:o.fade };
  };
  const link = (f, to, route, o={}) => links.push({ f, to, route, e:svg('path', { fill:'none', stroke:'var(--ink)', 'stroke-width':1.5, 'stroke-linejoin':'round' }, gl), ...o });
  if (kind === 'stories') {
    /* One long page of text becomes six cards */
    const page = svg('rect', { x:36, y:14, width:528, height:392, rx:14, fill:'var(--bg)', stroke:'var(--line)', 'stroke-width':1.5 }, back); custom.push(p => { page.style.opacity = 1 - smooth(.05, .5, p); });
    const W = []; for (let i = 0; i < 6; i++) W.push(['t' + i, 114], ['b' + i, 140], ['d' + i, 110], ['m' + i + 0, 94], ['m' + i + 1, 76]);
    const from = {}; let k = 0; shuffle(W); for (let r = 0; r < 10; r++) { let x = 68; for (let c = 0; c < 3; c++) { const [id, w] = W[k++]; from[id] = [x + w / 2, 50 + r * 35.5]; x += w + 14; } }
    for (let i = 0; i < 6; i++) node('c' + i, 'card', [104 + (i % 3) * 196, 104 + Math.floor(i / 3) * 208], [104 + (i % 3) * 196, 104 + Math.floor(i / 3) * 208], { w:178, h:188, d:i / 6, fade:1 });
    for (let i = 0; i < 6; i++) { const x = 104 + (i % 3) * 196, y = 104 + Math.floor(i / 3) * 208, d = i / 6;
      node('t' + i, 'bar', from['t' + i], [x - 14, y - 64], { w:114, h:10, d, fill:'var(--accent)' }); node('b' + i, 'bar', from['b' + i], [x - 1, y - 34], { w:140, h:6, d, fill:'var(--line)' }); node('d' + i, 'bar', from['d' + i], [x - 16, y - 16], { w:110, h:6, d, fill:'var(--line)' });
      [0, 1].forEach(q => { node('k' + i + q, 'tick', [x - 58, y + 24 + q * 34], [x - 58, y + 24 + q * 34], { d, fade:1 }); node('m' + i + q, 'bar', from['m' + i + q], [x + 14 - q * 9, y + 24 + q * 34], { w:94 - q * 18, h:6, d }); }); }
  }
  if (kind === 'wallet') {
    const o = { w:158, h:66 };
    node('in', 'task', [470, 342], [92, 112], { ...o, key:'drawings.cash_in', d:0 }); node('wal', 'task', [130, 78], [300, 112], { ...o, key:'drawings.wallet', acc:1, d:.25 }); node('out', 'task', [250, 342], [508, 112], { ...o, key:'drawings.cash_out', d:.5 }); node('com', 'task', [470, 78], [300, 310], { ...o, key:'drawings.commissions', d:.7 }); node('rep', 'task', [130, 210], [508, 310], { ...o, key:'drawings.reporting', d:1 });
    link('in', 'wal', [[171, 112], [221, 112]]); link('wal', 'out', [[379, 112], [429, 112]]); link('wal', 'com', [[300, 145], [300, 277]]); link('com', 'rep', [[379, 310], [429, 310]]); link('out', 'rep', [[508, 145], [508, 277]]);
    link('in', 'rep', null, { gone:1 }); link('com', 'out', null, { gone:1 }); link('in', 'com', null, { gone:1 });
  }
  if (kind === 'tree') {
    /* A flat heap of files becomes a tree */
    const cells = shuffle([...Array(18).keys()]).map(c => [80 + (c % 6) * 88, 86 + Math.floor(c / 6) * 124]); let c = 0;
    node('r', 'folder', cells[c++], [300, 44], { w:84, h:58, acc:1, d:0 });
    [105, 300, 495].forEach((x, i) => { node('f' + i, 'folder', cells[c++], [x, 178], { w:68, h:48, d:.3 + i * .1 }); link('r', 'f' + i, i === 1 ? [[300, 73], [300, 154]] : [[300, 73], [300, 112], [x, 112], [x, 154]], { late:1 });
      for (let k = 0; k < 4; k++) { const id = 'd' + i + k; node(id, 'doc', cells[c++], [x + (k % 2 ? 31 : -31), 278 + (k > 1 ? 78 : 0)], { w:46, h:58, d:.55 + i * .1 + k * .04 }); if (k < 2) link('f' + i, id, [[x, 202], [x, 226], [x + (k ? 31 : -31), 226], [x + (k ? 31 : -31), 249]], { late:1 }); } });
  }
  if (kind === 'series') {
    svg('path', { d:'M24 392H576', stroke:'var(--ink)', 'stroke-width':1.5 }, back); const ax = svg('text', { x:576, y:382, 'text-anchor':'end', 'font-size':18 }, s); texts.push([ax, 'drawings.time']);
    const la = svg('text', { x:576, y:52, 'text-anchor':'end', 'font-size':20 }, s), lb = svg('text', { x:576, y:338, 'text-anchor':'end', 'font-size':20 }, s); lb.style.fill = 'var(--accent)'; texts.push([la, 'drawings.stable'], [lb, 'drawings.declining']);
    for (let i = 0; i < 10; i++) { const dec = i % 3 === 0, e = svg('path', { fill:'none', stroke:dec ? 'var(--accent)' : 'var(--ink)', 'stroke-width':dec ? 2.25 : 1.4, opacity:dec ? 1 : .6, 'stroke-linejoin':'round' }, gl), n = Array.from({ length:50 }, () => rnd() - .5), o = [rnd() * 6, 70 + i * 28];
      custom.push(p => { const q = smooth(0, 1, clamp(p * 1.4 - i / 10 * .4)); let d = ''; n.forEach((z, j) => { const u = j / 49, x = 24 + u * 552; const a = o[1] + z * 74 + Math.sin(u * 8 + o[0]) * 24; const b = dec ? 118 + i * 5 + 150 * smooth(.12, .95, u) : 74 + i * 7 + Math.sin(u * 4 + o[0]) * 2.5; d += (j ? 'L' : 'M') + x.toFixed(1) + ' ' + clamp(lerp(a, b, q), 12, 384).toFixed(1); }); e.setAttribute('d', d); }); }
    custom.push(p => { la.style.opacity = lb.style.opacity = smooth(.75, 1, p); });
  }
  const along = (pts, f) => { const L = [0]; pts.forEach((p, i) => { if (i) L.push(L[i-1] + Math.hypot(p[0] - pts[i-1][0], p[1] - pts[i-1][1])); }); const d = f * L.at(-1); let j = 1; while (j < L.length - 1 && L[j] < d) j++; const k = (d - L[j-1]) / ((L[j] - L[j-1]) || 1); return [lerp(pts[j-1][0], pts[j][0], k), lerp(pts[j-1][1], pts[j][1], k)]; };
  let P = 0;
  function draw(p) {
    P = p; custom.forEach(f => f(p));
    for (const id in nodes) { const n = nodes[id], q = smooth(0, 1, clamp(p * 1.5 - n.d * .5)); n.x = lerp(n.a[0], n.b[0], q); n.y = lerp(n.a[1], n.b[1], q); n.q = q; n.e.setAttribute('transform', `translate(${n.x.toFixed(1)} ${n.y.toFixed(1)})`); if (n.fade) n.e.style.opacity = smooth(.4, .95, q); }
    links.forEach(l => { const a = nodes[l.f], b = nodes[l.to], q = Math.min(a.q, b.q), K = 24; let d = '';
      if (!l.route) d = `M${a.x} ${a.y}L${b.x} ${b.y}`;
      else if (q > .999) d = polyline(l.route, p => p);
      else for (let i = 0; i <= K; i++) { const u = i / K, r = along(l.route, u); d += (i ? 'L' : 'M') + lerp(lerp(a.x, b.x, u), r[0], q).toFixed(1) + ' ' + lerp(lerp(a.y, b.y, u), r[1], q).toFixed(1); }
      l.e.setAttribute('d', d); l.e.style.opacity = l.gone ? 1 - smooth(.05, .5, p) : l.late ? smooth(.75, 1, q) : 1; });
  }
  const tog = html('div', 'fig__tog', fig); tog.setAttribute('role', 'group');
  const [bA, bB] = [0, 1].map(i => { const b = html('button', '', tog); b.type = 'button'; b.addEventListener('click', () => { api.auto = false; go(i); }); return b; });
  let tw;
  function go(i, now) { bA.setAttribute('aria-pressed', i === 0); bB.setAttribute('aria-pressed', i === 1); tw?.kill(); if (now || still()) return draw(i); const o = { p:P }; tw = G.to(o, { p:i, duration:1.5, ease:'power1.inOut', onUpdate:() => draw(o.p) }); }
  function label() { s.setAttribute('aria-label', t('drawings.alt_' + kind)); tog.setAttribute('aria-label', t('drawings.state')); bA.textContent = t(kind === 'series' ? 'drawings.raw' : 'drawings.before'); bB.textContent = t(kind === 'series' ? 'drawings.modelled' : 'drawings.after'); texts.forEach(([e, k]) => { e.textContent = t(k); }); }
  const api = { fig, go, label, auto:true }; label(); go(still() ? 1 : 0, true); return api;
}
const figures = $$('.fig').map(makeFigure);
onLang.push(() => figures.forEach(f => f.label()));

/* ---------- Skill map. The skills and their links come from content/site/expertise.json. ---------- */
const ids = (c, l) => l.map(i => c + i), COLS = { a:ids('s', MAP.a), b:ids('s', MAP.b) }, WORKS = Object.fromEntries(Object.entries(MAP.works).map(([i, l]) => ['w' + i, ids('s', l)]));
const KEY = k => `expertise.${k[0] === 's' ? 'skills' : 'works'}.${k.slice(1)}.name`;
const map = $('#map'), mapSvg = $('.map__lines'), say = $('#mapSay');
const mapBtn = {}, mapLinks = []; let picked = Object.keys(WORKS)[0] ?? null, hovered = null;
(function buildMap() {
  const add = (col, id, key) => { const b = html('button', '', html('li', '', $(`[data-col=${col}]`))); b.type = 'button'; b.setAttribute('aria-pressed', 'false'); mapBtn[id] = { b, key, col };
    b.addEventListener('click', () => { picked = picked === id ? null : id; hovered = null; showMap(); });
    b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hovered = id; showMap(); } });
    b.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { hovered = null; showMap(); } }); };
  COLS.a.forEach(k => add('a', k, KEY(k))); Object.keys(WORKS).forEach(k => add('w', k, KEY(k))); COLS.b.forEach(k => add('b', k, KEY(k)));
  for (const w in WORKS) WORKS[w].forEach(k => mapLinks.push({ k, w, e:svg('path', {}, mapSvg) }));
})();
const plain = k => t(k).replace(/\u00AD/g, '');
function showMap() {
  const sel = hovered || picked, isWork = sel in WORKS;
  const near = new Set(sel ? [sel] : []);
  mapLinks.forEach(l => { const on = sel && (l.k === sel || l.w === sel); l.e.classList.toggle('on', !!on); if (on) { near.add(l.k); near.add(l.w); } });
  map.classList.toggle('has-sel', !!sel); mapSvg.classList.toggle('has-sel', !!sel);
  for (const id in mapBtn) { mapBtn[id].b.classList.toggle('on', near.has(id)); mapBtn[id].b.setAttribute('aria-pressed', picked === id); }
  if (!sel) say.textContent = t('labels.map_empty');
  else { const others = [...near].filter(i => i !== sel).map(i => plain(mapBtn[i].key)); say.textContent = `${plain(mapBtn[sel].key)}. ${t(isWork ? 'labels.map_skills' : 'labels.map_used')}: ${others.join(', ')}.`; }
  $$('.on', mapSvg).forEach(e => mapSvg.append(e));
}
function drawMap() {
  const o = map.getBoundingClientRect(); if (!o.width) return; const B = {};
  for (const id in mapBtn) { const r = mapBtn[id].b.getBoundingClientRect(); B[id] = { l:r.left - o.left, r:r.right - o.left, y:r.top - o.top + r.height / 2 }; }
  const slim = innerWidth < 900, edge = slim ? Math.max(...COLS.a.concat(COLS.b).map(k => B[k].r)) : 0;
  mapLinks.forEach(l => { const k = B[l.k], w = B[l.w], left = k.l < w.l, x1 = left ? (slim ? edge : k.r) : k.l, x2 = left ? w.l : w.r, m = (x1 + x2) / 2;
    l.e.setAttribute('d', `M${x1.toFixed(1)} ${k.y.toFixed(1)}C${m.toFixed(1)} ${k.y.toFixed(1)} ${m.toFixed(1)} ${w.y.toFixed(1)} ${x2.toFixed(1)} ${w.y.toFixed(1)}`); });
}
function labelMap() { for (const id in mapBtn) mapBtn[id].b.textContent = t(mapBtn[id].key); showMap(); }
onLang.push(labelMap); new ResizeObserver(drawMap).observe(map);

/* ---------- Timeline: a straight line that fills as you scroll ---------- */
const journey = $('#journey'), track = $('#track'), jl = $('#journeyLine'), [jBase, jFill] = $$('path', jl), jDots = $('g', jl), stops = $$('.stop');
let jP = 0, jDraw = () => {};
function measureJourney() {
  const T0 = track.getBoundingClientRect(), box = stops.map(s => s.getBoundingClientRect()), row = Math.abs(box[0].top - box.at(-1).top) < 4;
  while (jDots.childElementCount < stops.length) svg('circle', { r:8 }, jDots);
  let pts, len, line;
  if (row) { const y = box[0].top - T0.top - 26, x0 = box[0].left - T0.left; pts = box.map(b => [b.left - T0.left + 9, y]); len = box.at(-1).right - T0.left - x0 - 9; line = h => `M${x0 + 9} ${y}h${h.toFixed(1)}`; }
  else { const x = $('.journey__stops').getBoundingClientRect().left - T0.left + 10, ys = $$('.stop__date').map(e => { const r = e.getBoundingClientRect(); return r.top - T0.top + r.height / 2; }); pts = ys.map(y => [x, y]); len = box.at(-1).bottom - T0.top - ys[0]; line = h => `M${x} ${ys[0]}v${h.toFixed(1)}`; }
  const at = pts.map(p => row ? p[0] - pts[0][0] : p[1] - pts[0][1]);
  [...jDots.children].forEach((c, i) => { c.setAttribute('cx', pts[i][0]); c.setAttribute('cy', pts[i][1]); });
  jBase.setAttribute('d', line(len));
  jDraw = p => { const h = len * p; jFill.setAttribute('d', line(h)); stops.forEach((s, i) => { const on = h >= at[i] - 2; s.classList.toggle('on', on); jDots.children[i].classList.toggle('on', on); }); };
  jDraw(jP);
}
const showJourney = p => { jP = p; jDraw(p); };
let jT = null; const longList = () => Math.abs(stops[0].getBoundingClientRect().top - stops.at(-1).getBoundingClientRect().top) > 4;
function journeyMotion() {
  if (still()) return showJourney(1);
  jT?.kill(true); journey.classList.add('is-pinned');
  const pin = innerWidth >= 900 && track.offsetHeight <= innerHeight; journey.classList.toggle('is-pinned', pin); measureJourney();
  const o = { refreshPriority:2, onUpdate:s => showJourney(s.progress), onRefresh:s => { measureJourney(); showJourney(s.progress); } };
  jT = pin ? ST.create({ ...o, trigger:journey, start:'top top', end:() => '+=' + innerHeight * .9, pin:true, anticipatePin:1 })
           : ST.create({ ...o, trigger:'.journey__stops', start:'top 62%', end:innerWidth >= 900 && !longList() ? 'top 12%' : 'bottom 72%' });
}

/* The menu shows the section you are in; the last one counts as soon as the page ends */
let seen = '', atEnd = false, marked;
function mark() { const id = atEnd ? 'contact' : seen; if (id === marked) return; marked = id; $$('.bar__nav a').forEach(a => a.hash === '#' + id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); }
let sy = 0; const bar = $('#bar'), prog = $('#progress');
function onScroll() { sy = scrollY; const max = root.scrollHeight - innerHeight; prog.style.transform = `scaleX(${max > 0 ? clamp(sy / max).toFixed(4) : 0})`; bar.classList.toggle('is-solid', sy > 6); atEnd = max > 0 && max - sy < 4; mark(); }

/* ---------- Scroll choreography ---------- */
let lenis = null;
function choreography() {
  if (still()) { measureJourney(); showJourney(1); return; }
  if (window.Lenis && mqFine.matches) { lenis = new Lenis({ lerp:.11 }); lenis.on('scroll', ST.update); G.ticker.add(s => lenis.raf(s * 1000)); G.ticker.lagSmoothing(0); }
  ST.config({ ignoreMobileResize:true });
  if (live) ST.create({ trigger:hero, start:'top top', end:() => '+=' + innerHeight * (innerWidth < 700 ? .8 : 1.1), pin:true, anticipatePin:1, invalidateOnRefresh:true, refreshPriority:3,
    onUpdate(s) { heroP = clamp(s.progress / .84); const [a, b] = $('#cue').children; a.style.opacity = 1 - smooth(0, .25, heroP); b.style.opacity = smooth(.9, 1, heroP); } });
  journeyMotion();
  const mm = G.matchMedia();
  figures.forEach(f => { const turn = $('[data-turn]', f.fig.closest('.case'));
    mm.add({ wide:'(min-width:900px)', slim:'(max-width:899px)' }, c => { ST.create({ trigger:c.conditions.wide ? turn : f.fig, start:c.conditions.wide ? 'top 62%' : 'top 42%', onEnter:() => f.auto && f.go(1), onLeaveBack:() => f.auto && f.go(0) }); }); });
  resolveHeadings();
}

/* ---------- Anchors, menu, active section ---------- */
const menu = $('#menu');
function goTo(id) { const el = document.getElementById(id); if (!el) return false; const at = el.closest('.pin-spacer') || el, tight = el.matches('.edu,.case,.posts'); const focus = () => el.focus({ preventScroll:true }); const y = () => at.getBoundingClientRect().top + scrollY - (tight ? bar.offsetHeight + 32 : 0);
  if (lenis) lenis.scrollTo(y(), { duration:1.3, force:true, onComplete() { if (Math.abs(y() - scrollY) > 4) lenis.scrollTo(y(), { immediate:true, force:true }); focus(); } }); else { at.scrollIntoView({ behavior:still() ? 'auto' : 'smooth' }); focus(); } return true; }
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a || a.classList.contains('skip')) return; const id = a.hash.slice(1); if (menu.open) menu.close(); if (goTo(id)) { e.preventDefault(); try { history.replaceState(null, '', '#' + id); } catch {} } });
$('#menuOpen').addEventListener('click', () => { menu.showModal(); lenis?.stop(); });
$('#menuClose').addEventListener('click', () => menu.close());
menu.addEventListener('close', () => lenis?.start());
const spy = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { seen = e.target.id; mark(); } }), { rootMargin:'-45% 0px -54% 0px' });
$$('main > section').forEach(s => spy.observe(s));

$('#year').textContent = Math.max(2026, new Date().getFullYear());

/* ---------- Contact: copy address ---------- */
const copyBtn = $('#copyMail');
copyBtn.addEventListener('click', async () => { let ok = true; try { await navigator.clipboard.writeText(copyBtn.previousElementSibling.textContent.trim()); } catch { ok = false; } $('#copySay').textContent = t(ok ? 'labels.email_copied' : 'labels.email_copy_failed'); copyBtn.textContent = t(ok ? 'labels.copied' : 'labels.copy_failed'); setTimeout(() => { copyBtn.textContent = t('labels.copy'); $('#copySay').textContent = ''; }, 2600); });

/* ---------- Pointer details (mouse only, off with reduced motion) ---------- */
function pointerDetails() {
  if (still() || !mqFine.matches) return;
  root.classList.add('has-cursor');
  const c = $('#cursor'), cx = G.quickTo(c, 'x', { duration:.35, ease:'power3' }), cy = G.quickTo(c, 'y', { duration:.35, ease:'power3' });
  addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; if (c.style.opacity !== '1') { G.set(c, { x:e.clientX, y:e.clientY }); c.style.opacity = '1'; } cx(e.clientX); cy(e.clientY); c.classList.toggle('is-over', !!e.target.closest?.('a,button')); }, { passive:true });
  document.addEventListener('pointerleave', () => { c.style.opacity = '0'; });
  $$('[data-magnet]').forEach(b => { const x = G.quickTo(b, 'x', { duration:.5, ease:'power3' }), y = G.quickTo(b, 'y', { duration:.5, ease:'power3' }); b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(), ox = G.getProperty(b, 'x'), oy = G.getProperty(b, 'y'); x((e.clientX - (r.left - ox + r.width / 2)) * .28); y((e.clientY - (r.top - oy + r.height / 2)) * .36); }); b.addEventListener('pointerleave', () => { x(0); y(0); }); });
}

/* ---------- Start ---------- */
(async function start() {
  let saved; try { saved = localStorage.getItem('lang'); } catch {}
  setLang(new URLSearchParams(location.search).get('lang') || saved || 'en');
  fitName(); drawStill(); measureJourney(); onScroll();
  addEventListener('scroll', onScroll, { passive:true });
  const wait = (p, ms) => Promise.race([p.catch(() => {}), new Promise(r => setTimeout(r, ms))]);
  await wait(document.fonts.load('600 20px ' + css('--font').split(',')[0], 'Aə').then(() => document.fonts.ready), 1800);
  fitName(); drawStill();
  live = await startScene(); if (!live) drawStill();
  await wait(document.fonts.ready, 800);
  choreography(); ST?.refresh(); pointerDetails(); drawMap(); onScroll();
  const relayout = () => { fitName(); live ? live.resize() : drawStill(); if (!still()) journeyMotion(); measureJourney(); ST?.refresh(); drawMap(); onScroll(); };
  onLang.push(() => { live ? live.relabel() : drawStill(); document.fonts.ready.then(relayout); });
  document.fonts.ready.then(() => { relayout(); if (location.hash.length > 1) goTo(location.hash.slice(1)); });
  let sw = stage.clientWidth, sh = stage.clientHeight;
  new ResizeObserver(() => { if (stage.clientWidth === sw && stage.clientHeight === sh) return; sw = stage.clientWidth; sh = stage.clientHeight; live ? live.resize() : drawStill(); }).observe(stage);
  let rz, lw = innerWidth; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (!mqFine.matches && innerWidth === lw) return; lw = innerWidth; relayout(); }, 160); });
  mqReduce.addEventListener('change', () => location.reload());
  window.__look = () => { live?.recolour(); relayout(); };
  root.dataset.ready = '1';
})();
