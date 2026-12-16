// Fundo WebGL, janela do hero inclinando para o mouse, bordas dos cards acesas pelo cursor, log ao vivo e menu.
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;

/* shared pointer, eased; 0..1 across the viewport */
const ptr = { x: .62, y: .4, tx: .62, ty: .4 };
if (fine && !still) addEventListener('pointermove', e => { ptr.tx = e.clientX / innerWidth; ptr.ty = e.clientY / innerHeight; }, { passive: true });

/* ---------- WebGL ground: diffuse blue / aqua / amber glows over a perspective floor lit by the pointer ---------- */
(function field() {
  const canvas = document.getElementById('field');
  const gl = canvas && canvas.getContext('webgl', { antialias: false, alpha: false });
  if (!gl) return; // the CSS gradients on .hero__ground are the still fallback

  const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const fs = `precision mediump float;
uniform vec2 r;uniform float t;uniform vec2 m;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p=p*2.02+vec2(1.7,9.2);a*=.5;}return v;}
float glow(vec2 p,vec2 c,float s){vec2 d=p-c;return exp(-dot(d,d)/s);}
void main(){
 vec2 uv=gl_FragCoord.xy/r;float ar=r.x/r.y;vec2 p=vec2(uv.x*ar,uv.y);
 float s=t*.03;
 vec2 w=vec2(fbm(p*1.3+vec2(s,0.)),fbm(p*1.3+vec2(4.1,-s)))-.5;
 vec2 q=p+w*.35;
 vec3 c=mix(vec3(.018,.024,.04),vec3(.028,.04,.066),uv.y);
 float k=smoothstep(.45,1.4,ar)*.6+.4; // portrait screens: dimmer light, the text sits on it
 c+=vec3(.16,.36,.85)*glow(q,vec2(ar*.80+.05*sin(s*2.),.80),.13)*.46*k;
 c+=vec3(.12,.72,.66)*glow(q,vec2(ar*.66,.40+.04*cos(s*1.7)),.06)*.30*k;
 c+=vec3(.95,.62,.26)*glow(q,vec2(ar*.99,.12),.04)*.20*k;
 c+=vec3(.20,.42,.90)*glow(q,vec2(ar*.08,.98),.07)*.12*k;
 vec2 mp=vec2(m.x*ar,1.-m.y);
 c+=vec3(.25,.55,.95)*glow(p,mp,.05)*.10;
 // perspective floor
 float hz=.36+(.5-m.y)*.03;
 if(uv.y<hz){
  float z=.22/(hz-uv.y+.001);
  float x=(uv.x-.5-(m.x-.5)*.06)*z*1.6;
  float zz=z-t*.12;
  vec2 g=(.5-abs(fract(vec2(x,zz))-.5))/fwidthApprox(z);
  float line=1.-smoothstep(0.,1.,min(g.x,g.y));
  float fade=smoothstep(0.,.2,hz-uv.y)*exp(-z*.18);
  float lit=.35+1.4*glow(p,mp,.12);
  c+=vec3(.36,.62,.95)*line*fade*lit*.10;
 }
 c+=(h(gl_FragCoord.xy+t)-.5)/255.*2.;
 gl_FragColor=vec4(c,1.);}`.replace(/fwidthApprox\(z\)/, '(z*.035+.02)');

  const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null; };
  const v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs);
  if (!v || !f) return;
  const prog = gl.createProgram(); gl.attachShader(prog, v); gl.attachShader(prog, f); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uR = gl.getUniformLocation(prog, 'r'), uT = gl.getUniformLocation(prog, 't'), uM = gl.getUniformLocation(prog, 'm');

  const scale = .5; // half resolution: the field is soft anyway
  const size = () => {
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * scale));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * scale));
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  const t0 = performance.now() - 12000;
  const draw = now => {
    gl.uniform2f(uR, canvas.width, canvas.height);
    gl.uniform1f(uT, still ? 12 : (now - t0) / 1000);
    gl.uniform2f(uM, ptr.x, ptr.y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  let last = 0, visible = true, raf = 0;
  const loop = now => {
    raf = 0;
    if (!visible || document.hidden) return;
    if (now - last > 33) { draw(now); last = now; } // ~30fps
    raf = requestAnimationFrame(loop);
  };
  const start = () => { if (!still && !raf) raf = requestAnimationFrame(loop); };
  size(); draw(performance.now()); canvas.classList.add('on');
  addEventListener('resize', () => { size(); draw(performance.now()); });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; start(); }).observe(canvas);
  document.addEventListener('visibilitychange', start);
  start();
})();

/* ---------- hero window leans gently toward the pointer (never on scroll) ---------- */
const tiltEl = document.querySelector('[data-tilt]');
if (tiltEl && fine && !still) {
  (function tick() {
    ptr.x += (ptr.tx - ptr.x) * .06; ptr.y += (ptr.ty - ptr.y) * .06;
    tiltEl.style.setProperty('--ry', ((ptr.x - .5) * 6 - 6).toFixed(2) + 'deg');
    tiltEl.style.setProperty('--rx', ((.5 - ptr.y) * 4 + 3).toFixed(2) + 'deg');
    requestAnimationFrame(tick);
  })();
}

/* ---------- cards: border and wash lit where the cursor is ---------- */
if (fine) document.querySelectorAll('.card, .btn').forEach(el => el.addEventListener('pointermove', e => {
  const b = el.getBoundingClientRect();
  el.style.setProperty('--mx', e.clientX - b.left + 'px');
  el.style.setProperty('--my', e.clientY - b.top + 'px');
}, { passive: true }));

/* ---------- nav: glass after the first scroll; phone menu ---------- */
const nav = document.querySelector('.nav');
const onScroll = () => nav.classList.toggle('is-scrolled', scrollY > 8);
addEventListener('scroll', onScroll, { passive: true }); onScroll();

const btn = document.querySelector('.nav__menu'), menu = document.getElementById('menu');
const setMenu = open => {
  btn.setAttribute('aria-expanded', open);
  btn.firstElementChild.textContent = open ? 'Fechar' : 'Menu';
  menu.hidden = !open;
  document.body.style.overflow = open ? 'hidden' : '';
};
btn.addEventListener('click', () => setMenu(menu.hidden));
menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); btn.focus(); } });

document.querySelectorAll('.blocks span').forEach((b, n) => b.style.setProperty('--i', n));

/* ---------- RAG pulse travels the graph's height ---------- */
const g = document.querySelector('.g');
if (g) new ResizeObserver(() => g.style.setProperty('--gh', g.offsetHeight - 6 + 'px')).observe(g);

/* ---------- live feed: one log, two views (hero keeps 3 lines, case 01 keeps 4) ---------- */
const lines = [
  ['k', 'integra', 'OAuth com o certificado do escritório · procuração ok'],
  ['k', 'integra', 'Caixa Postal · tarefa na fila do módulo'],
  ['k', 'classif', 'mensagem → setor · despacho decisório'],
  ['k', 'odoo', 'card criado no Helpdesk · sem duplicar'],
  ['w', 'integra', 'timeout do SERPRO · estado indeterminado'],
  ['k', 'retry', 'serviço idempotente · nova tentativa'],
  ['k', 'scale', 'workers acompanham a carga · 4 a 10'],
  ['k', 'router', 'CNPJ 04.•••.•••/0001-•• → fila do certificado'],
  ['k', 'ecac', 'sessão reaproveitada · patchright com Chrome'],
  ['k', 'hcaptcha', 'desafio resolvido com Gemini'],
  ['k', 'ecac', 'compensação de ofício via REST do portal'],
  ['k', 'ocr', 'termo de intimação lido · pdfplumber'],
  ['k', 's3', 'PDF salvo · portal e card atualizados'],
  ['k', 'grafana', 'métricas e logs · Prometheus · Loki'],
];
const logs = [...document.querySelectorAll('[data-log]')];
const wk = document.querySelector('[data-workers]');
let i = 0, on = 6;
const ts = () => new Date().toLocaleTimeString('pt-BR', { hour12: false });
const push = () => {
  const [c, k, t] = lines[i++ % lines.length];
  const stamp = ts();
  logs.forEach(ol => {
    if (ol.closest('.is-paused')) return;
    const li = document.createElement('li');
    li.innerHTML = `<span class="t">${stamp}</span><span class="${c}">${k}</span><span class="m">${t}</span>`;
    ol.append(li);
    while (ol.children.length > +ol.dataset.log) ol.firstChild.remove();
  });
  if (wk && !wk.closest('.is-paused')) {
    on = Math.min(10, Math.max(4, on + (Math.random() < .5 ? -1 : 1))); // the real range: 4 to 10 workers
    [...wk.children].forEach((b, n) => b.classList.toggle('on', n < on));
  }
};
for (let n = 0; n < 4; n++) push();
if (!still) setInterval(push, 1600);

/* ---------- one pause control per moving panel ---------- */
const PAUSE = '<svg viewBox="0 0 10 10" aria-hidden="true"><rect x="1.5" y="1" width="2.4" height="8" rx=".6"/><rect x="6.1" y="1" width="2.4" height="8" rx=".6"/></svg>';
const PLAY = '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2 1l7 4-7 4z"/></svg>';
if (!still) document.querySelectorAll('[data-live]').forEach(panel => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'pause'; b.innerHTML = PAUSE;
  b.setAttribute('aria-label', 'Pausar animação');
  b.addEventListener('click', () => {
    const paused = panel.classList.toggle('is-paused');
    b.innerHTML = paused ? PLAY : PAUSE;
    b.setAttribute('aria-label', paused ? 'Retomar animação' : 'Pausar animação');
  });
  (panel.querySelector('.win__bar, .ui__bar') || panel).append(b);
});
