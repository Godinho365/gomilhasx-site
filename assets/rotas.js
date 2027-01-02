// Fundo do topo da página inicial: mapa de rotas vivo (canvas 2D, sem biblioteca).
// Malha de pontos + arcos dourados entre "cidades", com pulsos de luz correndo e leve reação ao mouse.
// Não passa atrás do texto (área apagada com borda suave). Com "reduzir movimento" desenha uma vez e para.
(function () {
  var hero = document.querySelector(".hero.rotas, .topo-rotas, .page-hero[data-tema]"); if (!hero) return;
  var cv = document.createElement("canvas"); cv.className = "rotas-cv"; cv.setAttribute("aria-hidden", "true");
  var g = cv.getContext("2d"); if (!g) return;
  hero.insertBefore(cv, hero.firstChild);
  var parado = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var W = 0, H = 0, P = [], R = [], malha = document.createElement("canvas"), texto = null, mx = 0, my = 0, vis = true, raf = 0, ult = 0;
  // cidades em fração da tela: no computador ficam nas laterais e embaixo; no celular, embaixo do texto
  var LARGO = { p: [[.05, .6], [.17, .27], [.3, .8], [.03, .9], [.83, .24], [.96, .46], [.72, .76], [.93, .88]],
    r: [[0, 1], [0, 2], [3, 2], [2, 6], [6, 4], [4, 5], [5, 7], [6, 7], [1, 3]] };
  var ESTREITO = { p: [[.06, .71], [.3, .67], [.93, .68], [.72, .74], [.1, .9], [.95, .9]], r: [[0, 1], [1, 3], [3, 2], [0, 4], [2, 5], [1, 2]] };
  function medir() {
    var b = hero.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); W = b.width; H = b.height;
    cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
    var m = W < 760 ? ESTREITO : LARGO;
    P = m.p.map(function (p) { return [p[0] * W, p[1] * H]; });
    R = m.r.map(function (r, i) { return { a: P[r[0]], b: P[r[1]], v: .07 + (i % 4) * .018, o: i * .23, alto: W < 760 ? 34 : 70 + (i % 3) * 26 }; });
    malha.width = cv.width; malha.height = cv.height; var k = malha.getContext("2d"); k.setTransform(d, 0, 0, d, 0, 0);
    for (var x = 12; x < W; x += 22) for (var y = 12; y < H; y += 22) {
      var v = Math.sin(x / 130) * Math.cos(y / 105) + Math.sin((x + y) / 190); if (v < .1) continue;
      k.fillStyle = "rgba(140,175,225," + (.1 + .17 * Math.min(1, v)) + ")"; k.beginPath(); k.arc(x, y, 1.4, 0, 7); k.fill(); }
    texto = null;
    hero.querySelectorAll("h1,.sub,.cta2b,.portas-nota,.lead-p,.voo-info,[data-sem-rota]").forEach(function (e) { var q = e.getBoundingClientRect(), l = q.left - b.left, t = q.top - b.top;
      var r = { l: l, t: t, r: l + q.width, b: t + q.height };
      texto = texto ? { l: Math.min(texto.l, r.l), t: Math.min(texto.t, r.t), r: Math.max(texto.r, r.r), b: Math.max(texto.b, r.b) } : r; });
  }
  function ponto(r, t, dx, dy) { var ax = r.a[0], ay = r.a[1], bx = r.b[0], by = r.b[1], cx = (ax + bx) / 2, cy = Math.min(ay, by) - r.alto, u = 1 - t;
    return [u * u * ax + 2 * u * t * cx + t * t * bx + dx, u * u * ay + 2 * u * t * cy + t * t * by + dy]; }
  function desenhar(s) {
    g.clearRect(0, 0, W, H); var dx = mx * 14, dy = my * 10;
    g.drawImage(malha, mx * 6, my * 4, W, H);
    R.forEach(function (r) {
      g.strokeStyle = "rgba(217,164,65,.38)"; g.lineWidth = 1.2; g.beginPath();
      g.moveTo(r.a[0] + dx, r.a[1] + dy); g.quadraticCurveTo((r.a[0] + r.b[0]) / 2 + dx, Math.min(r.a[1], r.b[1]) - r.alto + dy, r.b[0] + dx, r.b[1] + dy); g.stroke();
      var t = (s * r.v + r.o) % 1.15;
      for (var i = 0; i < 18; i++) { var q = t - i * .011; if (q < 0 || q > 1) continue; var p = ponto(r, q, dx, dy);
        g.fillStyle = "rgba(255,224,150," + (1 - i / 18) + ")"; g.beginPath(); g.arc(p[0], p[1], 2.6 - i * .11, 0, 7); g.fill(); } });
    P.forEach(function (p, i) { var k = (s * .5 + i * .37) % 1;
      g.strokeStyle = "rgba(217,164,65," + (.5 * (1 - k)) + ")"; g.lineWidth = 1.2; g.beginPath(); g.arc(p[0] + dx, p[1] + dy, 4 + k * 16, 0, 7); g.stroke();
      g.fillStyle = "#ffd98a"; g.beginPath(); g.arc(p[0] + dx, p[1] + dy, 3, 0, 7); g.fill(); });
    if (texto) { g.save(); g.globalCompositeOperation = "destination-out"; g.shadowColor = "#000"; g.shadowBlur = 40 * (cv.width / W);
      g.fillStyle = "#000"; g.fillRect(texto.l + 10, texto.t + 6, texto.r - texto.l - 20, texto.b - texto.t - 12); g.restore(); }
  }
  function quadro(n) { raf = 0; if (n - ult > 30) { ult = n; desenhar(n / 1000); } if (vis && !document.hidden) raf = requestAnimationFrame(quadro); }
  function ligar() { if (!raf && !parado) raf = requestAnimationFrame(quadro); }
  medir(); desenhar(3); cv.classList.add("on");
  new ResizeObserver(function () { medir(); desenhar(ult / 1000 || 3); }).observe(hero);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { medir(); desenhar(ult / 1000 || 3); });
  if (parado) return;
  addEventListener("pointermove", function (e) { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; }, { passive: true });
  new IntersectionObserver(function (e) { vis = e[0].isIntersecting; if (vis) ligar(); }).observe(hero);
  document.addEventListener("visibilitychange", ligar); ligar();
})();
