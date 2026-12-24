/* GONORTE · Teste 4 · Comportamento da página (versão 3)
   1. Aplica os endereços e dados de config.js.
   2. Formulários: destino, campos de origem do anúncio (utm_*) e o botão que leva ao formulário.
   3. Menu do celular (o mesmo do gonorte.com.br) e os efeitos da referência Shelfline: revelar ao rolar, linhas que
      escurecem, vitrine que cresce e pasta que se abre. Os efeitos ficam parados para quem pede menos movimento.
   4. Evento Lead: agora é do GO Tracker (data-gt-submit no <body> da página de obrigado), com a permissão do aviso de cookies
      do gonorte.com.br (assets/consentimento.js, que é quem carrega o pixel).
   Nada aqui simula envio ou sucesso do formulário. */
(function () {
  "use strict";

  var C = window.GN_CONFIG || {};
  var raiz = document.documentElement;
  var semMovimento = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function todos(seletor, base) { return Array.prototype.slice.call((base || document).querySelectorAll(seletor)); }
  function limitar(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

  /* 1. Endereços e dados */
  todos("[data-href]").forEach(function (a) {
    var valor = C[a.getAttribute("data-href")];
    if (valor) a.setAttribute("href", valor);
  });
  todos("[data-config]").forEach(function (el) {
    var valor = C[el.getAttribute("data-config")];
    if (valor) el.textContent = valor;
  });
  todos("[data-config-email]").forEach(function (a) {
    var valor = C[a.getAttribute("data-config-email")];
    if (valor) { a.textContent = valor; a.setAttribute("href", "mailto:" + valor); }
  });

  /* 2. Formulários */
  var parametros = new URLSearchParams(window.location.search);
  var formularios = todos("form[data-formulario]");
  if (formularios.length && !C.formAction && window.console) {
    console.warn("GONORTE: formAction está vazio em config.js. Os formulários ainda não enviam para lugar nenhum.");
  }
  formularios.forEach(function (form) {
    if (C.formAction) form.setAttribute("action", C.formAction);
    ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"].forEach(function (nome) {
      var campo = form.querySelector('input[name="' + nome + '"]');
      var valor = parametros.get(nome);
      if (campo && valor) campo.value = valor.slice(0, 200);
    });
    var pagina = form.querySelector('input[name="pagina"]');
    if (pagina) pagina.value = window.location.href.split("?")[0].split("#")[0];
  });
  todos("[data-ir-formulario]").forEach(function (link) {
    link.addEventListener("click", function (evento) {
      var alvo = document.getElementById("formulario");
      var primeiro = document.getElementById("nome") || document.getElementById("email");
      if (!alvo || !primeiro) return;
      evento.preventDefault();
      primeiro.focus({ preventScroll: true });
      alvo.scrollIntoView({ behavior: semMovimento ? "auto" : "smooth", block: "start" });
    });
  });

  /* 3. Menu do celular: abre e fecha (Esc e clique num item fecham) */
  var menuBotao = document.querySelector(".menu-btn");
  var menuPainel = document.getElementById("menu-site");
  if (menuBotao && menuPainel) {
    var abrirMenu = function (aberto) {
      menuPainel.hidden = !aberto;
      menuBotao.setAttribute("aria-expanded", String(aberto));
      menuBotao.setAttribute("aria-label", aberto ? "Fechar menu" : "Abrir menu");
      menuBotao.querySelector("use").setAttribute("href", aberto ? "#i-close" : "#i-menu");
    };
    menuBotao.addEventListener("click", function () { abrirMenu(menuPainel.hidden); });
    menuPainel.addEventListener("click", function (e) { if (e.target.closest("a")) abrirMenu(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") abrirMenu(false); });
  }

  /* Efeitos */
  // Revelar ao rolar
  var revelar = todos("[data-revelar]");
  if (semMovimento || !("IntersectionObserver" in window)) {
    revelar.forEach(function (el) { el.classList.add("visivel"); });
  } else {
    var observador = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("visivel"); observador.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    revelar.forEach(function (el) { observador.observe(el); });
  }

  // Efeitos ligados à rolagem
  var linhas = todos(".corredor li");
  var vitrine = document.querySelector(".vitrine");
  var trilho = vitrine && vitrine.querySelector(".vitrine-trilho");
  var fixa = vitrine && vitrine.querySelector(".vitrine-fixa");
  var pasta = document.querySelector(".pasta-cena");
  var pedido = false;

  function quadro() {
    pedido = false;
    var alto = window.innerHeight;

    if (semMovimento) return;

    linhas.forEach(function (li) {
      var r = li.getBoundingClientRect();
      li.style.setProperty("--p", limitar((alto * 0.92 - r.top) / (alto * 0.38)).toFixed(3));
    });

    if (trilho && fixa) {
      var rt = trilho.getBoundingClientRect();
      var curso = rt.height - alto;
      var v = curso > 0 ? limitar(-rt.top / (curso * 0.75)) : 1;
      fixa.style.setProperty("--v", v.toFixed(3));
      fixa.style.setProperty("--vc", limitar((v - 0.72) * 4).toFixed(3));
    }

    if (pasta) {
      var rp = pasta.getBoundingClientRect();
      pasta.style.setProperty("--o", limitar((alto * 0.95 - rp.top) / (alto * 0.6)).toFixed(3));
    }
  }
  function pedirQuadro() { if (!pedido) { pedido = true; window.requestAnimationFrame(quadro); } }
  window.addEventListener("scroll", pedirQuadro, { passive: true });
  window.addEventListener("resize", pedirQuadro);
  quadro();

  /* 4. Evento Lead (página de obrigado): sai do GO Tracker (/assets/go-tracker.js) pelo atributo data-gt-submit do <body>,
     como lead_form_submit, uma vez por aba e só com a permissão do aviso de cookies; o Pixel recebe "Lead" com event_id. */
})();
