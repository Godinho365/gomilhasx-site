// Cenas 3D da GONORTE (estilo "brinquedo", cores da marca). Duas cenas no mesmo arquivo:
//   start(slot)        topo: globo com viajante, agente e milheiro, avião com rastro, etiqueta de preço caindo,
//                      robô de automação, capelo de aprendizado, nuvens e brilhos.
//   startTrilha(slot)  "caminho GONORTE": um personagem anda pela trilha e para em 4 estações
//                      (Aprender, Organizar, Negociar, Automatizar), cada uma com a sua animação.
// Gerar assets/hero-3d.js (só o que as cenas usam do Three.js entra no arquivo):
//   npm pack three && tar xzf three-*.tgz
//   npx esbuild ferramentas/hero-3d/hero-3d.src.js --bundle --minify --format=esm --target=es2019 \
//     --alias:three=./package/build/three.module.js --legal-comments=eof --outfile=assets/hero-3d.js
// A página só carrega o arquivo depois do texto, e nunca em "reduzir movimento", economia de dados ou aparelho
// fraco: nesses casos ficam as ilustrações SVG paradas do HTML.
import {
  Scene, PerspectiveCamera, WebGLRenderer, Group, Mesh, IcosahedronGeometry, SphereGeometry, CapsuleGeometry,
  BoxGeometry, CylinderGeometry, TorusGeometry, ConeGeometry, PlaneGeometry, MeshStandardMaterial, MeshBasicMaterial,
  HemisphereLight, DirectionalLight, Vector3, Sprite, SpriteMaterial, CanvasTexture, Points, BufferGeometry,
  Float32BufferAttribute, PointsMaterial, CatmullRomCurve3, TubeGeometry, AdditiveBlending, SRGBColorSpace,
} from "three";

const INK = 0x102442, GOLD = 0xd9a441, GOLD_D = 0x9c7224, TEAL = 0x2bb3a3, CORAL = 0xf07a5f, SLATE = 0x5a6b85,
  SKIN = 0xf2c6a0, SKIN2 = 0x9a6a48, WHITE = 0xffffff, GREEN = 0x25d366, RED = 0xc0392b;
const mat = (color, extra = {}) => new MeshStandardMaterial({ color, flatShading: true, roughness: .65, metalness: .05, ...extra });
const easeBack = x => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const clamp01 = x => Math.max(0, Math.min(1, x));

// etiqueta com texto (sprite): preço, selos
function label(lines, { w = 256, h = 128, bg = "#fff", fg = "#102442", border = "#102442", scale = .9 } = {}) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d");
  g.fillStyle = bg; g.strokeStyle = border; g.lineWidth = 8;
  const r = 28; g.beginPath(); g.moveTo(r, 4); g.arcTo(w - 4, 4, w - 4, h - 4, r); g.arcTo(w - 4, h - 4, 4, h - 4, r);
  g.arcTo(4, h - 4, 4, 4, r); g.arcTo(4, 4, w - 4, 4, r); g.closePath(); g.fill(); g.stroke();
  g.textAlign = "center"; g.textBaseline = "middle";
  lines.forEach(([t, size, color, strike], i) => {
    const y = h / 2 + (i - (lines.length - 1) / 2) * size * 1.05; g.font = `700 ${size}px system-ui, sans-serif`; g.fillStyle = color || fg;
    g.fillText(t, w / 2, y);
    if (strike) { const m = g.measureText(t).width; g.strokeStyle = RED_HEX; g.lineWidth = 6; g.beginPath(); g.moveTo(w / 2 - m / 2, y); g.lineTo(w / 2 + m / 2, y); g.stroke(); }
  });
  const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; // sem isto as cores saem lavadas
  const s = new Sprite(new SpriteMaterial({ map, transparent: true, depthWrite: false }));
  s.scale.set(scale * w / h, scale, 1); return s;
}
const RED_HEX = "#c0392b";

function person(shirt, skin, prop, hair = INK) {
  const g = new Group();
  const body = new Mesh(new CapsuleGeometry(.16, .26, 4, 8), mat(shirt)); body.position.y = .3; g.add(body);
  const head = new Mesh(new SphereGeometry(.15, 14, 12), mat(skin)); head.position.y = .64; g.add(head);
  const hairM = new Mesh(new SphereGeometry(.155, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2.2), mat(hair)); hairM.position.y = .66; g.add(hairM);
  [-.05, .05].forEach(x => { const e = new Mesh(new SphereGeometry(.018, 6, 6), mat(INK)); e.position.set(x, .65, .14); g.add(e); });
  const legs = new Mesh(new CylinderGeometry(.12, .1, .14, 8), mat(INK)); legs.position.y = .07; g.add(legs);
  const arm = new Group(); arm.position.set(-.19, .42, 0); const a = new Mesh(new CapsuleGeometry(.045, .16, 3, 6), mat(shirt)); a.position.y = .1; arm.add(a); g.add(arm);
  g.userData.arm = arm; g.userData.head = head;
  if (prop === "mala") { const m = new Mesh(new BoxGeometry(.2, .24, .1), mat(GOLD)); m.position.set(.27, .17, 0); g.add(m);
    const h = new Mesh(new TorusGeometry(.05, .015, 6, 12, Math.PI), mat(INK)); h.position.set(.27, .3, 0); g.add(h); }
  if (prop === "notebook") { const t = new Mesh(new BoxGeometry(.28, .02, .2), mat(0xdfe4ea)); t.position.set(0, .34, .2); g.add(t);
    const s = new Mesh(new BoxGeometry(.28, .18, .02), mat(INK, { emissive: 0x1c3d6e, emissiveIntensity: .6 })); s.position.set(0, .43, .3); s.rotation.x = -.35; g.add(s); }
  if (prop === "moeda") { const c = new Mesh(new CylinderGeometry(.11, .11, .03, 18), mat(GOLD, { metalness: .5, roughness: .3 }));
    c.rotation.z = Math.PI / 2; c.position.set(.27, .42, 0); g.add(c); g.userData.coin = c; }
  if (prop === "capelo") { const b = new Mesh(new BoxGeometry(.3, .02, .3), mat(INK)); b.position.y = .82; b.rotation.y = .5; g.add(b);
    const t = new Mesh(new CylinderGeometry(.09, .1, .07, 10), mat(INK)); t.position.y = .77; g.add(t);
    const f = new Mesh(new SphereGeometry(.025, 6, 6), mat(GOLD)); f.position.set(.13, .78, .08); g.add(f); }
  return g;
}

function plane() {
  const g = new Group();
  const body = new Mesh(new CapsuleGeometry(.07, .34, 4, 10), mat(WHITE)); body.rotation.z = Math.PI / 2; g.add(body);
  const wing = new Mesh(new BoxGeometry(.12, .02, .58), mat(GOLD)); g.add(wing);
  const tail = new Mesh(new BoxGeometry(.08, .14, .02), mat(GOLD)); tail.position.set(-.2, .08, 0); g.add(tail);
  const nose = new Mesh(new ConeGeometry(.065, .08, 10), mat(INK)); nose.rotation.z = -Math.PI / 2; nose.position.x = .25; g.add(nose);
  [-.06, .02, .1].forEach(x => { const w = new Mesh(new SphereGeometry(.018, 6, 6), mat(TEAL)); w.position.set(x, .03, .065); g.add(w); });
  return g;
}

function robot() {
  const g = new Group();
  const head = new Mesh(new BoxGeometry(.34, .26, .26), mat(SLATE)); head.position.y = .18; g.add(head);
  const eyes = [-.07, .07].map(x => { const e = new Mesh(new SphereGeometry(.035, 8, 8), new MeshBasicMaterial({ color: TEAL })); e.position.set(x, .2, .135); g.add(e); return e; });
  const ant = new Mesh(new CylinderGeometry(.012, .012, .12, 6), mat(INK)); ant.position.y = .37; g.add(ant);
  const bulb = new Mesh(new SphereGeometry(.035, 8, 8), new MeshBasicMaterial({ color: GOLD })); bulb.position.y = .45; g.add(bulb);
  const gear = new Group(); const ring = new Mesh(new CylinderGeometry(.12, .12, .04, 10), mat(GOLD)); ring.rotation.x = Math.PI / 2; gear.add(ring);
  for (let i = 0; i < 8; i++) { const t = new Mesh(new BoxGeometry(.05, .05, .04), mat(GOLD)); const a = i / 8 * Math.PI * 2; t.position.set(Math.cos(a) * .14, Math.sin(a) * .14, 0); gear.add(t); }
  gear.position.set(0, -.1, 0); g.add(gear);
  g.userData = { eyes, bulb, gear }; return g;
}

function onGlobe(obj, r, lat, lon) {
  const p = new Vector3().setFromSphericalCoords(r, Math.PI / 2 - lat, lon);
  obj.position.copy(p); obj.lookAt(p.clone().multiplyScalar(2)); obj.rotateX(Math.PI / 2);
}

function sparkles(n, spread, color = GOLD, size = .05) {
  const pos = []; for (let i = 0; i < n; i++) pos.push((Math.random() - .5) * spread, (Math.random() - .3) * spread * .6, (Math.random() - .5) * spread * .6);
  const geo = new BufferGeometry(); geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  return new Points(geo, new PointsMaterial({ color, size, transparent: true, opacity: .8, blending: AdditiveBlending, depthWrite: false }));
}

// motor comum: renderer, tamanho, pausa fora da tela e na aba escondida
function stage(slot, fov, camPos, draw) {
  const canvas = document.createElement("canvas"); canvas.setAttribute("aria-hidden", "true");
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new Scene(); const camera = new PerspectiveCamera(fov, 1, .1, 60); camera.position.copy(camPos);
  scene.add(new HemisphereLight(0xffffff, 0xcfd6e2, 1.7)); const sun = new DirectionalLight(0xffffff, 1.5); sun.position.set(3, 5, 5); scene.add(sun);
  const st = { renderer, scene, camera, w: 1, h: 1, mx: 0, my: 0 };
  const resize = () => { const b = slot.getBoundingClientRect(); st.w = b.width || 1; st.h = b.height || 1; renderer.setSize(st.w, st.h, false); camera.aspect = st.w / st.h; camera.updateProjectionMatrix(); st.onResize && st.onResize(); };
  let visible = true, raf = 0; const t0 = performance.now();
  const frame = now => { raf = 0; draw((now - t0) / 1000); renderer.render(scene, camera); if (visible && !document.hidden) raf = requestAnimationFrame(frame); };
  st.loop = () => { if (!raf) raf = requestAnimationFrame(frame); };
  addEventListener("pointermove", e => { st.mx = e.clientX / innerWidth - .5; st.my = e.clientY / innerHeight - .5; }, { passive: true });
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) st.loop(); }).observe(slot);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) st.loop(); });
  st.mount = () => { resize(); new ResizeObserver(resize).observe(slot); slot.appendChild(canvas); st.loop(); requestAnimationFrame(() => slot.classList.add("is-3d")); };
  return st;
}

export function start(slot) {
  let world, people, orbit, jet, trail, tag, tagOld, rb, clouds, spark, R = 1.55, tagY = 1.3;
  const st = stage(slot, 34, new Vector3(0, .6, 7.4), t => {
    const pop = easeBack(clamp01(t / 1.3)); world.scale.setScalar(Math.max(.001, pop));
    world.rotation.y = t * .22; world.rotation.x = .3 + st.my * .12; world.rotation.z = st.mx * .08;
    people.forEach((p, i) => { p.userData.head.position.y = .64 + Math.sin(t * 2.4 + i) * .02; p.userData.arm.rotation.z = .4 + Math.sin(t * 5 + i * 2) * .5;
      if (p.userData.coin) p.userData.coin.rotation.x = t * 3; });
    const a = t * .6, rr = R + .6; jet.position.set(Math.cos(a) * rr, Math.sin(a * 2) * .12, Math.sin(a) * rr); jet.rotation.y = -a - Math.PI / 2; jet.rotation.x = Math.sin(a * 2) * .15;
    trail.forEach((d, i) => { const b = a - (i + 1) * .07; d.position.set(Math.cos(b) * rr, Math.sin(b * 2) * .12, Math.sin(b) * rr); d.scale.setScalar(1 - i / trail.length); });
    // preço "caindo": a etiqueta antiga sobe e some, a nova pula
    const k = (t % 5) / 5; tagOld.material.opacity = k < .45 ? 1 : Math.max(0, 1 - (k - .45) * 6); tagOld.position.y = tagY + (k > .45 ? (k - .45) * 1.2 : 0);
    tag.material.opacity = k < .5 ? 0 : 1; const pk = clamp01((k - .5) * 6); tag.scale.set(1.35 * easeBack(pk) + .001, .62 * easeBack(pk) + .001, 1);
    rb.position.y = -.35 + Math.sin(t * 1.6) * .08; rb.rotation.y = Math.sin(t * .8) * .5; rb.userData.gear.rotation.z = t * 2.5;
    const blink = (t % 3.2) < .12 ? .1 : 1; rb.userData.eyes.forEach(e => e.scale.y = blink); rb.userData.bulb.material.color.setHex(Math.sin(t * 6) > 0 ? GOLD : 0xffe08a);
    clouds.forEach(c => { const u = c.userData; u.a += .0025; c.position.set(Math.cos(u.a) * u.r, u.y + Math.sin(t + u.a) * .05, Math.sin(u.a) * u.r * .5 - .4); });
    spark.material.opacity = .45 + Math.sin(t * 3) * .35; spark.rotation.y = t * .05;
  });
  const { scene } = st;
  world = new Group(); world.position.y = -.75; scene.add(world);
  world.add(new Mesh(new IcosahedronGeometry(R, 2), mat(0x2f5a96)));
  [[.5, .3, .55], [-.2, 1.4, .45], [.15, 2.6, .5], [-.55, 3.7, .4], [.7, 4.6, .35], [-.1, 5.5, .42]].forEach(([la, lo, s]) => {
    const c = new Mesh(new IcosahedronGeometry(s, 0), mat(GOLD)); c.scale.set(1, .18, 1); onGlobe(c, R - .02, la, lo); world.add(c); });
  people = [person(TEAL, SKIN, "mala"), person(SLATE, SKIN2, "notebook"), person(CORAL, SKIN, "moeda", 0x5a3d2b), person(GOLD_D, SKIN, "capelo", 0x3b2a20)];
  [[1.02, .4], [.98, 1.95], [1.05, 3.5], [.97, 5.05]].forEach(([la, lo], i) => { onGlobe(people[i], R - .01, la, lo); world.add(people[i]); });
  orbit = new Group(); orbit.position.y = -.55; orbit.rotation.set(.35, 0, .25); scene.add(orbit);
  const ring = new Mesh(new TorusGeometry(R + .6, .008, 6, 120), mat(GOLD, { transparent: true, opacity: .5 })); ring.rotation.x = Math.PI / 2; orbit.add(ring);
  jet = plane(); orbit.add(jet);
  trail = Array.from({ length: 14 }, () => { const d = new Mesh(new SphereGeometry(.035, 6, 6), new MeshBasicMaterial({ color: WHITE, transparent: true, opacity: .7 })); orbit.add(d); return d; });
  tagOld = label([["exemplo", 24, "#6b6b6b"], ["R$ 1.250", 50, "#6b6b6b", true]], { border: "#c9ccd2" }); tagOld.position.set(2.5, 1.3, .6); tagOld.scale.set(1.35, .62, 1); scene.add(tagOld);
  tag = label([["exemplo", 24, "#1f7a45"], ["R$ 960", 54, "#1f7a45"]], { border: "#1f7a45", bg: "#eafaf0" }); tag.position.set(2.5, .9, .6); scene.add(tag);
  rb = robot(); rb.position.set(-2.15, -1.05, .5); scene.add(rb);
  clouds = [];
  for (let i = 0; i < 5; i++) { const c = new Group();
    [[0, 0, .16], [.16, .03, .12], [-.15, .02, .11]].forEach(([x, y, r]) => { const s = new Mesh(new SphereGeometry(r, 8, 6), mat(WHITE)); s.position.set(x, y, 0); c.add(s); });
    c.userData = { a: i * 1.3, r: R + 1 + (i % 2) * .3, y: -.7 + i * .4 }; scene.add(c); clouds.push(c); }
  spark = sparkles(70, 7); scene.add(spark);
  st.onResize = () => { const m = st.w < 600; st.camera.position.z = m ? 9.6 : 6.6; tag.position.x = tagOld.position.x = m ? 1.35 : 2.5; tagY = m ? 2.05 : 1.3; tag.position.y = m ? 1.95 : .9; rb.position.x = m ? -1.55 : -2.6; rb.position.y = -.6; };
  st.mount();
}

export function startTrilha(slot) {
  const stations = [-3.3, -1.1, 1.1, 3.3];
  let walker, book, bars, coinX, rb, pathY = 0, glow;
  const st = stage(slot, 30, new Vector3(0, 3.1, 8.2), t => {
    st.camera.position.x = st.mx * .6; st.camera.lookAt(0, .55, 0);
    // o personagem anda de estação em estação e para 1,2 s em cada uma
    const leg = 2.2, cyc = t % (leg * 4), i = Math.floor(cyc / leg), f = (cyc % leg) / leg;
    const from = stations[i], to = stations[(i + 1) % 4], moving = f > .55;
    const m = moving ? (f - .55) / .45 : 0, x = i === 3 && moving ? from + (stations[0] - from) * m : from + (to - from) * m;
    walker.position.set(x, pathY, .9); walker.position.y = pathY + (moving ? Math.abs(Math.sin(m * Math.PI * 4)) * .08 : 0);
    walker.rotation.y = moving ? (to > from || i === 3 ? (i === 3 ? -Math.PI / 2 : Math.PI / 2) : -Math.PI / 2) : 0;
    walker.userData.arm.rotation.z = moving ? Math.sin(t * 12) * .6 : .3 + Math.sin(t * 6) * .4;
    glow.position.x = stations[i]; glow.material.opacity = moving ? .15 : .35 + Math.sin(t * 6) * .1;
    book.rotation.y = Math.sin(t * 1.5) * .3; book.position.y = .55 + Math.sin(t * 2) * .05;
    bars.forEach((b, j) => { const v = .25 + (Math.sin(t * 1.8 + j) * .5 + .5) * (.35 + j * .18); b.scale.y = v; b.position.y = .38 + v * .25; });
    const c = (t * .9) % 2, ph = c < 1 ? c : 2 - c; coinX.position.set(stations[2] - .35 + ph * .7, .75 + Math.sin(ph * Math.PI) * .45, .1); coinX.rotation.x = t * 6;
    rb.userData.gear.rotation.z = t * 3; rb.position.y = .35 + Math.sin(t * 2) * .05; rb.userData.bulb.material.color.setHex(Math.sin(t * 8) > 0 ? GOLD : 0xffe08a);
  });
  const { scene } = st;
  const curve = new CatmullRomCurve3([new Vector3(-4.2, 0, .9), new Vector3(-2, 0, 1.1), new Vector3(0, 0, .8), new Vector3(2, 0, 1.1), new Vector3(4.2, 0, .9)]);
  const road = new Mesh(new TubeGeometry(curve, 80, .2, 6, false), mat(0xe8e2d2)); road.scale.y = .15; scene.add(road);
  const groundMat = mat(0xf3efe4);
  stations.forEach(x => { const p = new Mesh(new CylinderGeometry(.75, .8, .14, 20), groundMat); p.position.set(x, -.02, 0); scene.add(p); });
  glow = new Mesh(new CylinderGeometry(.8, .8, .02, 24), new MeshBasicMaterial({ color: GOLD, transparent: true, opacity: .3 })); glow.position.y = .06; scene.add(glow);
  // 1. Aprender: livro aberto e capelo
  book = new Group(); [-1, 1].forEach(s => { const pg = new Mesh(new BoxGeometry(.32, .03, .42), mat(WHITE)); pg.position.x = s * .17; pg.rotation.z = s * -.18; book.add(pg); });
  const cover = new Mesh(new BoxGeometry(.7, .02, .46), mat(INK)); cover.position.y = -.03; book.add(cover);
  const cap = new Mesh(new BoxGeometry(.3, .02, .3), mat(GOLD_D)); cap.position.set(0, .28, 0); cap.rotation.y = .6; book.add(cap);
  book.position.set(stations[0], .55, 0); scene.add(book);
  // 2. Organizar: painel com barras subindo
  const scr = new Mesh(new BoxGeometry(1, .7, .06), mat(INK)); scr.position.set(stations[1], .72, -.2); scene.add(scr);
  bars = [0, 1, 2].map(j => { const b = new Mesh(new BoxGeometry(.16, .5, .04), mat(j === 2 ? TEAL : GOLD)); b.position.set(stations[1] - .26 + j * .26, .5, -.15); scene.add(b); return b; });
  // 3. Negociar: dois personagens trocando a moeda
  const p1 = person(TEAL, SKIN, null), p2 = person(CORAL, SKIN2, null, 0x5a3d2b);
  p1.position.set(stations[2] - .45, .05, 0); p1.rotation.y = .9; p2.position.set(stations[2] + .45, .05, 0); p2.rotation.y = -.9; scene.add(p1, p2);
  coinX = new Mesh(new CylinderGeometry(.1, .1, .03, 18), mat(GOLD, { metalness: .5, roughness: .3 })); coinX.rotation.z = Math.PI / 2; scene.add(coinX);
  // 4. Automatizar: robô com engrenagem e balão do WhatsApp
  rb = robot(); rb.scale.setScalar(1.3); rb.position.set(stations[3], .35, 0); scene.add(rb);
  const bal = label([["Pedido pronto ✓", 44, "#fff"]], { w: 420, h: 110, bg: "#25d366", border: "#1aa851", scale: .34 }); bal.position.set(stations[3] + .2, 1.45, 0); scene.add(bal);
  walker = person(GOLD, SKIN, "mala"); scene.add(walker);
  const sp = sparkles(40, 9, GOLD, .04); sp.position.y = 1; scene.add(sp);
  st.onResize = () => { const z = Math.min(14, Math.max(5.6, 9.2 / (2 * Math.tan(15 * Math.PI / 180) * st.camera.aspect))); st.camera.position.z = z; st.camera.position.y = z * .36; };
  st.mount();
}
