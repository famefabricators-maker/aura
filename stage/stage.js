/* Tryb telewizora. Tło to jeden shader: kropla rośnie z miejsca wyspy, zalewa ekran, a potem powoli faluje w kolorach okładki. */
const W = window.wyspa, I = window.ICONS, $ = s => document.querySelector(s);
let drag = false;
const st = { media: null, thumb: null, lines: null, origin: { x: innerWidth / 2 - 90, y: innerHeight - 50, w: 180, h: 36 } };
for (const [id, ico, pl, en] of [['prev', 'prev', 'Poprzedni utwór', 'Previous track'], ['nextT', 'next', 'Następny utwór', 'Next track'], ['close', 'x', 'Zamknij (Esc)', 'Close (Esc)']]) { const b = $('#' + id); b.innerHTML = I.svg(ico); b.title = L(pl, en); b.setAttribute('aria-label', L(pl, en)); }
$('#note').innerHTML = I.svg('music');

// ---------- woda ----------
const cv = $('#water'), gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
const VS = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }`;
const FS = `#version 300 es
precision highp float;
uniform vec2 u_px, u_res; uniform vec4 u_o; uniform float u_t, u_time, u_mix, u_dim, u_up, u_ring, u_kick; uniform vec3 u_ac; uniform sampler2D u_a, u_b; out vec4 o;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float box(vec2 p, vec2 b){ float r = min(b.x, b.y); vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float water(vec2 p){
  vec2 c = u_o.xy; float H = u_res.y, far = length(vec2(max(c.x, u_res.x - c.x), H)) * 1.32;
  float s = smoothstep(0.0, 0.07, u_t), R = far * pow(u_t, 2.1);
  float d = box(p - c, u_o.zw * 0.5 * s);
  // słup wody idzie najpierw w stronę środka ekranu, potem rozlewa się na boki
  vec2 q = p - c - vec2(0.0, u_up * R * 0.42); q.x *= mix(1.5, 0.92, smoothstep(0.1, 0.6, u_t));
  float n = noise(q / (90.0 + R * 0.34) + vec2(u_time * 0.35, -u_up * u_time * 0.8)) * 0.68 + noise(q / (40.0 + R * 0.13) - vec2(0.0, u_time * 0.9)) * 0.32;
  d = smin(d, length(q) - R * (0.86 + 0.36 * n), 34.0 + R * 0.25);
  // krople lecą przed falą i zlewają się z nią
  for (int i = 0; i < 6; i++) {
    float f = float(i), a = clamp((u_t - 0.06 - f * 0.035) / 0.5, 0.0, 1.0); if (a <= 0.0) continue;
    vec2 g = c + vec2((hash(vec2(f, 3.0)) - 0.5) * u_res.x * 0.62 * a, u_up * H * (0.5 + 0.42 * hash(vec2(f, 7.0))) * (1.0 - pow(1.0 - a, 2.2)));
    d = smin(d, length(p - g) - (12.0 + 24.0 * hash(vec2(f, 11.0))) * smoothstep(0.0, 0.2, a), 46.0);
  }
  return d;
}
vec3 album(vec2 uv){
  float t = u_time * 0.12; uv = 0.5 + (uv - 0.5) * (1.0 - 0.07 * u_kick);
  uv += 0.13 * sin(vec2(uv.y * 3.1 + t * 1.3, uv.x * 2.6 - t)) + 0.06 * sin(vec2(uv.y * 6.3 - t * 1.7, uv.x * 5.2 + t * 1.4));
  uv = clamp(uv * 0.86 + 0.07, 0.02, 0.98);
  return mix(texture(u_a, uv).rgb, texture(u_b, uv).rgb, u_mix);
}
void main(){
  vec2 p = vec2(gl_FragCoord.x, u_px.y - gl_FragCoord.y) * u_res / u_px, uv = p / u_res;
  float al = 1.0, rim = 0.0;
  if (u_t < 1.0) {
    float d = water(p), e = u_res.x / u_px.x; al = clamp(0.5 - d / e, 0.0, 1.0);
    if (al <= 0.0) { o = vec4(0.0); return; }
    // brzeg jak soczewka: załamuje kolory i łapie światło
    vec2 g = vec2(water(p + vec2(2.0, 0.0)) - d, water(p + vec2(0.0, 2.0)) - d) * 0.5; float k = exp(min(d, 0.0) / 34.0);
    uv -= g * k * 0.16; rim = exp(-abs(d + 3.0) / 3.2) * (0.35 + 0.4 * max(0.0, dot(g, normalize(vec2(-0.5, -0.8))))) + k * 0.07;
  }
  vec3 c = album(uv); float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = max(mix(vec3(l), c, 1.28), 0.0) * u_dim;
  vec2 v = p / u_res - 0.5; c *= 1.0 - dot(v, v) * 0.95;
  // na początku dookoła ekranu dwa razy przebiega fala świateł w kolorze okładki
  if (u_ring > 0.0 && u_ring < 5.4) {
    float e = min(min(p.x, u_res.x - p.x), min(p.y, u_res.y - p.y)), s = atan(v.y, v.x) / 6.28318, h = u_ring * 0.4;
    float w = pow(0.5 + 0.5 * cos(6.28318 * (s - h)), 3.0) + pow(0.5 + 0.5 * cos(6.28318 * (s - h + 0.5)), 3.0);
    float wide = u_res.y * (0.014 + 0.075 * w) * (0.75 + 0.5 * noise(vec2(cos(s * 6.28318), sin(s * 6.28318)) * 3.6 + vec2(u_time * 1.2, 9.0)));
    vec3 hue = mix(u_ac, 0.55 + 0.45 * cos(6.28318 * (s * 1.0 - u_ring * 0.18) + vec3(0.0, 2.1, 4.2)), 0.45);
    c += (hue * exp(-e / wide) * (0.25 + 1.25 * w) + exp(-e / 4.0) * (0.15 + 0.7 * w)) * smoothstep(0.0, 0.5, u_ring) * (1.0 - smoothstep(4.2, 5.4, u_ring));
  }
  c += rim; c += (hash(gl_FragCoord.xy + fract(u_time)) - 0.5) / 160.0;
  o = vec4(clamp(c, 0.0, 1.0) * al, al);
}`;
let loc = {}, tex = [], mixAt = 0, front = 0, dims = [0.6, 0.6], hasArt = false;
function initGL() {
  if (!gl) return false;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  for (const n of ['u_px', 'u_res', 'u_o', 'u_t', 'u_time', 'u_mix', 'u_dim', 'u_up', 'u_ring', 'u_kick', 'u_ac', 'u_a', 'u_b']) loc[n] = gl.getUniformLocation(pr, n);
  tex = [0, 1].map(i => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; });
  gl.uniform1i(loc.u_a, 0); gl.uniform1i(loc.u_b, 1);
  return true;
}
// najżywszy kolor okładki, rozjaśniony — nim świeci fala i kolorowe słowa
let accent = [1, 0.83, 0.55];
function vivid(d) {
  let best = 0, rgb = null;
  for (let i = 0; i < d.length; i += 16) { const a = Math.max(d[i], d[i + 1], d[i + 2]), z = Math.min(d[i], d[i + 1], d[i + 2]), q = (a - z) / 255 * (0.35 + a / 390); if (q > best) { best = q; rgb = [d[i], d[i + 1], d[i + 2]]; } }
  if (!rgb || best < 0.12) rgb = [255, 226, 178];
  const a = Math.max(...rgb), z = Math.min(...rgb), k = rgb.map(x => (x - z) / Math.max(1, a - z)); // pełne nasycenie, potem domieszka bieli
  accent = k.map(x => 0.42 + 0.58 * x); document.body.style.setProperty('--ac', `rgb(${accent.map(x => Math.round(x * 255)).join()})`);
}
// okładka → mała, mocno rozmyta plama kolorów; jasne okładki ciemniej, żeby biały tekst był czytelny
function paint(img) {
  const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d', { willReadFrequently: true });
  if (img) { x.filter = 'blur(9px)'; x.drawImage(img, -14, -14, 124, 124); }
  else { const g = x.createLinearGradient(0, 0, 96, 96); g.addColorStop(0, '#33406e'); g.addColorStop(1, '#6a3560'); x.fillStyle = g; x.fillRect(0, 0, 96, 96); }
  const d = x.getImageData(0, 0, 96, 96).data; let l = 0; for (let i = 0; i < d.length; i += 4) l += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
  l /= d.length / 4 * 255; vivid(d);
  const to = hasArt ? 1 - front : front; hasArt = true;
  gl.activeTexture(gl.TEXTURE0 + to); gl.bindTexture(gl.TEXTURE_2D, tex[to]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  dims[to] = Math.min(0.92, 0.3 / Math.max(l, 0.05)); front = to; mixAt = performance.now();
}
let openPanels = false, mode = 'wait', t0 = 0, rev = 0, last = 0, from = 1, ringAt = 0, kick = 0, dark = 0;
const OPEN = 1700, CLOSE = 1050;
function size(k) { const w = Math.round(innerWidth * k), h = Math.round(innerHeight * k); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); } }
function frame(now) {
  if (mode === 'gone') return;
  requestAnimationFrame(frame);
  const moving = mode === 'open' || mode === 'close', mixing = now - mixAt < 1300;
  const ring = ringAt ? (now - ringAt) / 1000 : 0, lit = ring > 0 && ring < 5.4;
  if (!moving && now - last < (mixing || lit || kick > 0.02 ? 15 : 32)) return; // rozlane tło faluje powoli: 30 klatek na sekundę i połowa rozdzielczości wystarczą
  const dt = Math.min(60, now - last); last = now; kick *= Math.exp(-dt / 260); dark += ((document.body.classList.contains('kin') ? 1 : 0) - dark) * (1 - Math.exp(-dt / 350));
  if (mode === 'open' && !ringAt && rev > 0.8) ringAt = now;
  if (mode === 'open') { rev = Math.min(1, (now - t0) / OPEN); if (rev > 0.54 && !document.body.classList.contains('shown')) document.body.classList.add('shown'); if (rev >= 1) { mode = 'full'; W.send('stage-covered', true); if (openPanels) setPanels(true); } }
  if (mode === 'close') { const k = Math.min(1, (now - t0) / CLOSE); rev = from * (1 - k * k * (3 - 2 * k)); if (k >= 1) { mode = 'gone'; gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); W.send('stage-closed'); return; } }
  size(mode === 'full' ? 0.5 : 1);
  let m = Math.min(1, (now - mixAt) / 1200); m = m * m * (3 - 2 * m); const b = front === 1 ? m : 1 - m;
  const o = st.origin, cy = o.y + o.h / 2;
  gl.uniform2f(loc.u_px, cv.width, cv.height); gl.uniform2f(loc.u_res, innerWidth, innerHeight); gl.uniform4f(loc.u_o, o.x + o.w / 2, cy, o.w, o.h);
  gl.uniform1f(loc.u_t, rev); gl.uniform1f(loc.u_time, now / 1000 % 3600); gl.uniform1f(loc.u_mix, b); gl.uniform1f(loc.u_dim, (dims[0] * (1 - b) + dims[1] * b) * (1 - 0.34 * dark)); gl.uniform1f(loc.u_ring, ring); gl.uniform1f(loc.u_kick, kick); gl.uniform3f(loc.u_ac, ...accent); gl.uniform1f(loc.u_up, cy > innerHeight / 2 ? -1 : 1);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
function shut() { if (mode === 'close' || mode === 'gone') return; ringAt = 1; Spot.set(false); from = rev; t0 = performance.now(); mode = 'close'; document.body.classList.add('closing'); document.body.classList.remove('shown'); }

// ---------- utwór ----------
const fmt = s => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
let seek = null, seekHold = 0; // seek: ułamek utworu pod palcem; po puszczeniu trzymany, aż odtwarzacz potwierdzi nowe miejsce
const pos = () => { const m = st.media; if (!m) return 0; if (seek != null && m.end > 0) return seek * m.end; let p = m.pos || 0; if (m.playing && m.upd) p += (Date.now() - m.upd) / 1000; return m.end > 0 ? Math.min(p, m.end) : p; };
const FADE = { duration: 420, easing: 'ease' };
function put(node, text) { // napis przenika, a nie podmienia się skokiem
  if (node.dataset.v === text) return; node.dataset.v = text;
  if (!document.body.classList.contains('shown')) { node.textContent = text; return; }
  node.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: 'forwards' }).onfinish = e => { node.textContent = node.dataset.v; e.target.cancel(); node.animate([{ opacity: 0 }, { opacity: 1 }], FADE); };
}
function setMedia(m) {
  if (seek != null && !drag && (!m || !st.media || m.title !== st.media.title || Math.abs((m.pos || 0) - seek * m.end) < 4)) { seek = null; clearTimeout(seekHold); }
  if (!st.media || !m || m.title !== st.media.title) Spot.song();
  st.media = m; document.body.classList.toggle('noseek', !(m && m.end > 1)); const has = !!(m && m.has && (m.title || m.artist));
  document.body.classList.toggle('empty', !has); document.body.classList.toggle('paused', !has || !m.playing);
  $('#miniT').textContent = has ? m.title || '' : ''; $('#miniA').textContent = has ? m.artist || '' : ''; put($('#title'), has ? m.title || L('Bez tytułu', 'Untitled') : L('Nic teraz nie gra', 'Nothing is playing')); put($('#artist'), has ? m.artist || '' : L('Włącz muzykę, a pojawi się tutaj.', 'Play some music and it will appear here.'));
  const p = $('#play'), ico = has && m.playing ? 'pause' : 'play'; if (p.dataset.i !== ico) { p.dataset.i = ico; p.innerHTML = I.svg(ico); p.title = ico === 'pause' ? L('Pauza', 'Pause') : L('Odtwórz', 'Play'); p.setAttribute('aria-label', p.title); }
  tick();
}
let thumbT = 0;
function setThumb(d, now) { // między utworami okładka znika na chwilę — stara czeka na nową
  clearTimeout(thumbT); if (!d && !now) { thumbT = setTimeout(() => setThumb(null, true), 1200); return Promise.resolve(); }
  if (d && d === st.thumb) return Promise.resolve(); st.thumb = d;
  return new Promise(done => {
    const old = [...$('#cover').querySelectorAll('img')], drop = () => old.forEach(i => { i.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, fill: 'forwards' }).onfinish = () => i.remove(); });
    if (!d) { drop(); paint(null); return done(); }
    const im = new Image(); im.alt = '';
    im.onload = () => { if (st.thumb !== d) return done(); $('#cover').append(im); $('#miniArt').style.backgroundImage = `url("${d}")`; if (old.length) im.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: 'ease' }).onfinish = () => old.forEach(i => i.remove()); paint(im); done(); };
    im.onerror = () => { drop(); paint(null); done(); };
    im.src = d;
  });
}
// tekst: jedna kolumna wersów jadąca za utworem jak na sprężynie — przy przewijaniu paska płynie, zamiast podmieniać napisy
let words = true, lineY = [], rollY = null, rollGoal = 0, rollRaf = 0, rollLast = 0;
const showWords = () => { const b = $('#words'); b.classList.toggle('on', words); b.title = words ? L('Ukryj tekst', 'Hide lyrics') : L('Pokaż tekst', 'Show lyrics'); b.setAttribute('aria-label', b.title); b.setAttribute('aria-pressed', words); };
function setLyrics(l) {
  if (l === 'loading') l = null;
  st.lines = l && l.length && l[0].t != null ? l : null;
  if (st.lines) { $('#roll').replaceChildren(...st.lines.map(x => { const p = document.createElement('p'); p.textContent = x.text.trim() || '♪'; return p; })); measure(); }
  Kin.set(st.lines, st.lines ? st.lines[0].text : ''); tick();
}
function measure() { lineY = [...$('#roll').children].map(p => p.offsetTop + p.offsetHeight / 2); rollY = null; }
addEventListener('resize', () => { measure(); tick(); Kin.refit(); if (panels) layPanels(); }); document.fonts.ready.then(() => { measure(); tick(); });
function roll(now) {
  const dt = Math.min(50, now - rollLast); rollLast = now;
  if (rollY == null) rollY = rollGoal; else rollY += (rollGoal - rollY) * (1 - Math.exp(-dt / (drag ? 90 : 170)));
  const done = Math.abs(rollGoal - rollY) < 0.3; if (done) rollY = rollGoal;
  const box = innerHeight * 0.18, step = innerHeight * 0.056;
  $('#roll').style.transform = `translateY(${(box / 2 - rollY).toFixed(2)}px)`;
  const ps = $('#roll').children; for (let i = 0; i < ps.length; i++) { const d = Math.abs(lineY[i] - rollY); if (d > box) { if (ps[i].dataset.far !== '1') { ps[i].dataset.far = '1'; ps[i].style.opacity = 0; } continue; } ps[i].dataset.far = ''; const k = Math.max(0, 1 - d / step), e = k * k * (3 - 2 * k); ps[i].style.opacity = (0.3 + 0.7 * e).toFixed(3); ps[i].style.transform = `scale(${(0.86 + 0.14 * e).toFixed(4)})`; }
  rollRaf = done ? 0 : requestAnimationFrame(roll);
}
function tick() {
  const m = st.media; if (!m || !m.has) { $('#lyr').classList.remove('on'); return; }
  const p = pos(); $('#pos').textContent = fmt(p); $('#end').textContent = m.end > 1 ? '-' + fmt(m.end - p) : ''; $('#fill').style.transform = `translateX(${m.end > 1 ? (p / m.end - 1) * 100 : -100}%)`; $('#knob').style.left = (m.end > 1 ? p / m.end * 100 : 0) + '%';
  const l = st.lines; $('#lyr').classList.toggle('on', !!l && words); if (!l || !lineY.length) return;
  let i = -1; while (i + 1 < l.length && l[i + 1].t <= p + 0.3) i++;
  let y = lineY[Math.max(0, i)];
  if (drag && i >= 0 && i + 1 < l.length) y += (lineY[i + 1] - y) * Math.max(0, Math.min(1, (p + 0.3 - l[i].t) / Math.max(0.1, l[i + 1].t - l[i].t))); // pod palcem kolumna jedzie ciągle, a nie wers po wersie
  if (rollY == null || Math.abs(y - rollGoal) > 0.2) { rollGoal = y; if (!rollRaf) { rollLast = performance.now(); rollRaf = requestAnimationFrame(roll); } }
}
setInterval(tick, 200);
// napisy w wielu stylach na środku; bez śpiewu (wstęp, solówka) wraca okładka
let show = true, fontsOk = false;
Promise.all(['K Anton', 'K Slab', 'K Brush', 'K Abril', 'K Round'].map(f => document.fonts.load(`40px "${f}"`, 'Aąż'))).catch(() => {}).then(() => { fontsOk = true; });
setInterval(() => {
  const p = pos(), on = show && words && fontsOk && !!st.lines && !!(st.media && st.media.has) && document.body.classList.contains('shown') && Kin.singing(p);
  document.body.classList.toggle('kin', on); if (!on) Kin.clear(); else if (Kin.tick(p) && !drag) kick = 1;
}, 33);
const showLook = () => { const b = $('#look'); b.classList.toggle('on', show); b.title = show ? L('Zwykły tekst', 'Plain lyrics') : L('Tekst w różnych stylach', 'Lyrics in many styles'); b.setAttribute('aria-label', b.title); b.setAttribute('aria-pressed', show); };
$('#look').innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M10 3.2c.7 4.6 2.5 6.5 7.1 7.3-4.6.8-6.4 2.7-7.1 7.3-.7-4.6-2.5-6.5-7.1-7.3 4.6-.8 6.4-2.7 7.1-7.3z"/><path d="M18.3 13.6c.35 2.3 1.25 3.2 3.5 3.6-2.25.4-3.15 1.3-3.5 3.6-.35-2.3-1.25-3.2-3.5-3.6 2.25-.4 3.15-1.3 3.5-3.6z"/><path d="M18.6 2.4c.24 1.5.8 2.1 2.3 2.4-1.5.3-2.06.9-2.3 2.4-.24-1.5-.8-2.1-2.3-2.4 1.5-.3 2.06-.9 2.3-2.4z"/></svg>'; $('#look').onclick = () => { show = !show; showLook(); W.invoke('settings-set', { stageShow: show }); };

// ---------- panel Spotify ----------
let panels = false, panT = 0;
function layPanels() {
  const r = Math.round(Math.max(400, Math.min(640, innerWidth * 0.27))), l = Math.round(Math.max(260, Math.min(420, innerWidth * 0.18)));
  $('#panR').style.width = r + 'px'; $('#panL').style.width = l + 'px'; const s = document.body.style;
  s.setProperty('--pl', panels && Spot.linked ? l + 28 + 'px' : '0px'); s.setProperty('--pr', panels ? r + 28 + 'px' : '0px');
  clearTimeout(panT); panT = setTimeout(() => { measure(); tick(); Kin.refit(); }, 540);
}
function setPanels(on, save) {
  if (panels === on) return; panels = on; document.body.classList.toggle('panels', on); const b = $('#spot'); b.classList.toggle('on', on);
  b.title = on ? L('Schowaj Spotify', 'Hide Spotify') : L('Pokaż Spotify', 'Show Spotify'); b.setAttribute('aria-label', b.title); b.setAttribute('aria-pressed', on);
  layPanels(); Spot.set(on); if (save) W.invoke('settings-set', { stagePanels: on });
}
$('#spot').innerHTML = I.svg('list'); $('#spot').onclick = () => setPanels(!panels, true);

// ---------- sterowanie ----------
let idleT = 0;
const wake = () => { document.body.classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(() => { if (document.activeElement && document.activeElement.id === 'rQ') return; document.body.classList.add('idle'); }, 2600); };
// przewijanie: klik albo przeciągnięcie paska
const tr = $('#track');
const at = e => { const r = tr.getBoundingClientRect(); seek = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); wake(); tick(); };
const jump = f => { const m = st.media; if (!m || !(m.end > 1)) return; seek = Math.max(0, Math.min(0.999, f)); W.send('seek', seek * m.end); clearTimeout(seekHold); seekHold = setTimeout(() => { seek = null; tick(); }, 2500); tick(); };
tr.addEventListener('pointerdown', e => { if (e.button) return; clearTimeout(seekHold); drag = true; tr.classList.add('drag'); tr.setPointerCapture(e.pointerId); at(e); });
tr.addEventListener('pointermove', e => { if (drag) at(e); });
const drop = ok => { if (!drag) return; drag = false; tr.classList.remove('drag'); if (ok) jump(seek); else { seek = null; tick(); } };
tr.addEventListener('pointerup', () => drop(true)); tr.addEventListener('pointercancel', () => drop(false));
// głośność komputera: suwak, kółko myszy, strzałki góra/dół; M albo głośnik = wycisz
let vol = null, volDrag = false, volHold = 0, volSent = 0, volT = 0; const vt = $('#vtrack');
function drawVol() {
  const has = !!vol && vol.level != null; $('#vol').style.display = has ? '' : 'none'; if (!has) return;
  const f = vol.mute ? 0 : vol.level, ico = f < 0.005 ? 'volMute' : 'vol', b = $('#mute');
  $('#vfill').style.transform = `translateX(${(f - 1) * 100}%)`; $('#vknob').style.left = f * 100 + '%'; $('#vpct').textContent = Math.round(f * 100) + '%';
  if (b.dataset.i !== ico) { b.dataset.i = ico; b.innerHTML = I.svg(ico); } b.title = vol.mute ? L('Włącz dźwięk', 'Unmute') : L('Wycisz', 'Mute'); b.setAttribute('aria-label', b.title);
}
function setVol(v) { // najwyżej ok. 30 zmian na sekundę, ostatnia zawsze dochodzi
  if (!vol) return; v = Math.max(0, Math.min(1, v)); if (vol.mute && v > 0) W.send('mute', false);
  vol = { level: v, mute: false }; volHold = Date.now() + 500; drawVol(); wake();
  clearTimeout(volT); volT = setTimeout(() => { volSent = Date.now(); W.send('volume', vol.level); }, Math.max(0, 33 - (Date.now() - volSent)));
}
const toggleMute = () => { if (!vol) return; vol = { ...vol, mute: !vol.mute }; W.send('mute', vol.mute); drawVol(); wake(); };
W.on('vol', v => { if (volDrag || Date.now() < volHold) return; vol = v; drawVol(); }); // spóźnione odczyty nie cofają suwaka
const volAt = e => { const r = vt.getBoundingClientRect(); setVol((e.clientX - r.left) / r.width); };
vt.addEventListener('pointerdown', e => { if (e.button) return; volDrag = true; vt.classList.add('drag'); vt.setPointerCapture(e.pointerId); volAt(e); });
vt.addEventListener('pointermove', e => { if (volDrag) volAt(e); });
for (const n of ['pointerup', 'pointercancel']) vt.addEventListener(n, () => { volDrag = false; vt.classList.remove('drag'); });
$('#mute').onclick = toggleMute;
addEventListener('wheel', e => { if (e.target.closest && e.target.closest('.pan')) return; if (vol && e.deltaY) setVol((vol.mute ? 0 : vol.level) - Math.sign(e.deltaY) * Math.min(0.04, Math.abs(e.deltaY) / 2500)); }, { passive: true });
let lx = -1, ly = -1;
addEventListener('mousemove', e => { if (Math.abs(e.screenX - lx) + Math.abs(e.screenY - ly) > 3 && lx >= 0) wake(); lx = e.screenX; ly = e.screenY; });
document.body.classList.add('idle');
const cmd = a => W.send('media', a);
$('#prev').onclick = () => cmd('prev'); $('#nextT').onclick = () => cmd('next'); $('#play').onclick = () => cmd('toggle'); $('#words').innerHTML = I.svg('lyrics'); $('#words').onclick = () => { words = !words; showWords(); W.invoke('settings-set', words ? { stageLyrics: true, lyrics: true } : { stageLyrics: false }); tick(); };
$('#close').onclick = () => W.send('stage-toggle');
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') { if (e.key === 'Escape') { if (e.target.value) { e.target.value = ''; e.target.oninput(); } else e.target.blur(); } return; } // pisanie w wyszukiwarce nie steruje muzyką
  if (e.key === 'Escape') { if (!Spot.esc()) W.send('stage-toggle'); }
  else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); if (vol) setVol((vol.mute ? 0 : vol.level) + (e.key === 'ArrowUp' ? 0.04 : -0.04)); } else if (e.key === 'm' || e.key === 'M') toggleMute();
  else if (e.shiftKey && /^Arrow(Left|Right)$/.test(e.key)) { const m = st.media; if (m && m.end > 1) jump((pos() + (e.key === 'ArrowRight' ? 5 : -5)) / m.end); }
  else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); cmd('toggle'); } else if (e.key === 'ArrowRight') cmd('next'); else if (e.key === 'ArrowLeft') cmd('prev');
});
W.on('media', setMedia); W.on('thumb', d => setThumb(d)); W.on('lyrics', setLyrics); W.on('stage', c => { if (c === 'close') shut(); });

(async () => {
  const s = await W.invoke('stage-state');
  if (s.origin) st.origin = s.origin;
  $('#cover').style.setProperty('--from', (st.origin.y > innerHeight / 2 ? 30 : -30) + 'vh');
  let ok = false; try { ok = initGL(); } catch (e) { console.error(e); }
  if (!ok) { document.body.style.background = '#15161d'; window.paint = () => {}; }
  vol = s.vol || null; drawVol();
  words = s.words !== false; showWords(); show = s.show !== false; showLook(); $('#spot').title = L('Pokaż Spotify', 'Show Spotify');
  openPanels = !!s.panels; if (openPanels) await Spot.ask(); setMedia(s.media); setLyrics(s.lyrics); await setThumb(s.thumb, true); mixAt = -1e4;
  W.send('stage-ready');
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  t0 = performance.now();
  if (ok) { mode = 'open'; requestAnimationFrame(frame); }
  else { document.body.classList.add('shown'); W.send('stage-covered', true); W.on('stage', () => W.send('stage-closed')); }
})();
