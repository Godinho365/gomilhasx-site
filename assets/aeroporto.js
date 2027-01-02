// Movimentos da identidade GONORTE (tema de aeroporto), iguais em todas as páginas:
// 1. letreiro: as letras viram até formar o texto (.voo-info dd e .partidas b);  2. avião no topo, que anda com a rolagem;
// 3. chegadas: carimbo, etiquetas de bagagem, cartões de embarque, mapa e postais entram quando aparecem na tela.
// Só enfeite: sem o script, ou com "reduzir movimento", tudo fica visível e parado.
(function () {
  "use strict";
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
  var raiz = document.documentElement;

  // 1. letreiro
  var LETRAS = "ABCDEFGHIJKLMNOPRSTUVZ0123456789";
  function virar(el) {
    var fim = el.textContent, n = fim.length, t0 = 0; if (!n || el.children.length) return;
    var r = el.getBoundingClientRect(); el.style.minHeight = r.height + "px"; var cx = el.closest(".voo-info"); if (cx && !cx.style.width) cx.style.width = Math.ceil(cx.getBoundingClientRect().width) + "px"; // as letras trocam sem mexer no tamanho da caixa el.setAttribute("aria-label", fim);
    function q(t) {
      t0 = t0 || t; var p = (t - t0) / (420 + n * 26), s = "";
      for (var i = 0; i < n; i++) { var c = fim[i]; s += p * n > i || /[\s/.,()@-]/.test(c) ? c : LETRAS[(Math.floor(t / 55) + i * 7) % LETRAS.length]; }
      el.textContent = p >= 1 ? fim : s; if (p < 1) requestAnimationFrame(q); else { el.removeAttribute("aria-label"); el.style.minHeight = ""; if (cx) cx.style.width = ""; }
    }
    requestAnimationFrame(q);
  }

  // 3. chegadas (em fila dentro do mesmo grupo)
  var ALVOS = ".mapa li, .postal, .etiq .contact, .mito .carimbo, [data-classes] .pcard, .cracha, .ag-dores.turb li, .planta li, .bilhete, .final";
  var itens = document.querySelectorAll(ALVOS), ob = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (!e.isIntersecting) return; ob.unobserve(e.target); e.target.classList.add("chegou"); });
  }, { rootMargin: "0px 0px -8% 0px", threshold: .12 });
  Array.prototype.forEach.call(itens, function (el) {
    var irmaos = el.parentElement.children, k = Array.prototype.indexOf.call(irmaos, el); el.classList.add("chega"); el.style.setProperty("--k", Math.min(k, 7)); ob.observe(el);
  });
  raiz.classList.add("aero");
  var ol = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { ol.unobserve(e.target); virar(e.target); } }); }, { threshold: .6 });
  Array.prototype.forEach.call(document.querySelectorAll(".voo-info dd, .partidas tbody b"), function (el) { ol.observe(el); });

  // 2. avião da rolagem
  var barra = document.createElement("div"); barra.className = "rumo"; barra.setAttribute("aria-hidden", "true");
  barra.innerHTML = '<i></i><svg viewBox="0 0 24 24" width="22" height="22"><path d="M2 10.5l8 1.2L6.5 4H9l6 8 5.2.3c1.2.1 1.8.7 1.8 1.2s-.6 1.1-1.8 1.200L15 15l-6 8H6.500L10 15.300l-8 1.200L.5 19H-1l1-5.500L-1 8H.5z" transform="translate(1 -1.500)"/></svg>';
  document.body.appendChild(barra); var trilho = barra.firstChild, av = barra.lastChild, pedido = false;
  function andar() { pedido = false; var h = raiz.scrollHeight - innerHeight, p = h > 0 ? Math.min(1, scrollY / h) : 0;
    trilho.style.transform = "scaleX(" + p + ")"; av.style.transform = "translateX(" + p * (raiz.clientWidth - 24) + "px)"; barra.classList.toggle("on", scrollY > 60); }
  addEventListener("scroll", function () { if (!pedido) { pedido = true; requestAnimationFrame(andar); } }, { passive: true }); addEventListener("resize", andar); andar();
})();
