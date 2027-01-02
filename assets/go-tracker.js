// GO Tracker: a camada de eventos da GONORTE. Um script só, igual em todos os produtos (fonte: gomilhasx-site/assets/go-tracker.js;
// a GO Educação tem uma cópia em goeducacao-app/site/assets/go-tracker.js: mude aqui e copie para lá).
// O que faz:
// 1. gt("evento", {...}) valida o nome numa lista fechada, dá um event_id e completa os parâmetros comuns (página, tipo de
//    página, origem, produto, lead_id). Nenhum dado pessoal entra: nada de nome, e-mail, telefone, texto digitado nem query.
// 2. Eventos automáticos: rolagem (25/50/75/90%), clique para fora, WhatsApp, telefone, e-mail, interesse por produto pelo
//    destino do link e formulários marcados com data-gt-form (visto e começado; o envio é do script de cada formulário).
// 3. Origem: primeiro e último toque (utm_*, domínio de quem mandou, página de entrada, tipo: direta, orgânica, paga ou
//    referência). Sem permissão no aviso de cookies, fica só nesta aba (sessionStorage), como antes. Com "Analíticos" ou
//    "Marketing", vai para o cookie first-party gn_src em .gonorte.com.br por 90 dias, para valer no Manager, no Balcão e
//    na GO Educação e em visitas futuras. fbclid, gclid e ttclid só com "Marketing".
// 4. Entrega: os eventos entram no dataLayer só depois da permissão (até lá ficam numa fila curta), para o GTM receber
//    primeiro o Consent Mode. Sem permissão (recusou, ou saiu da página sem escolher), a fila vai só ao coletor próprio
//    como visita anônima: sem visitante do navegador, sem lead_id, sem primeiro toque e sem ids de clique; o visitante
//    vira "s-" + um id que só vale nesta aba, e o GO Leads nunca liga esses eventos a um lead (como o Umami). O Pixel da Meta, quando a pessoa permitiu "Marketing", recebe
//    os eventos de negócio com o mesmo event_id (eventID), para não contar duas vezes com a API de Conversões.
// 5. Medição pelo servidor (D-053 do GO Leads): com permissão, o corpo do coletor leva também o client id do GA
//    (Analíticos) e os cookies _fbp/_fbc e ids de clique (Marketing), para o GO Leads avisar o GA4 e a Meta quando o lead
//    fica qualificado ou compra. Nunca vão ao dataLayer nem aos pixels, e a visita anônima não leva nenhum.
// Depuração: ?gt_debug=1 (fica ligado nesta aba) mostra cada evento no console.
(function () {
  "use strict";
  if (window.gt && window.gt.v) return; // carregado duas vezes: o primeiro vale
  var V = 1, COOKIE = "gn_src", DIAS = 90, MAX_FILA = 40, SCRIPT = document.currentScript;
  var EVENTOS = ("page_view scroll outbound_click whatsapp_click phone_click email_click " +
    "lead_form_view lead_form_start lead_form_submit lead_created lead_qualified " +
    "balcao_interest manager_interest manager_signup supplier_interest milheiro_interest consultation_interest " +
    "ticket_quote_request course_interest product_interest " +
    "checkout_started purchase subscription_started booking_completed engaged_minute video_play quiz_step quiz_result").split(" ");
  // Parâmetros extras aceitos além dos comuns (o resto é descartado)
  var EXTRAS = ["form_id", "cta", "link_url", "link_domain", "link_type", "percent_scrolled", "value", "currency", "tool_name"];
  // Pixel da Meta: só os eventos de negócio (o PageView já sai do aviso de cookies)
  var META = { lead_form_submit: "Lead", manager_signup: "CompleteRegistration", whatsapp_click: "Contact", phone_click: "Contact",
    email_click: "Contact", checkout_started: "InitiateCheckout", balcao_interest: "ViewContent", manager_interest: "ViewContent",
    course_interest: "ViewContent", product_interest: "ViewContent" };
  // Fora do Pixel de propósito (sairiam em dobro com outro evento do mesmo clique): supplier_interest e milheiro_interest
  // (junto do *_interest do produto), consultation_interest (junto do whatsapp_click) e ticket_quote_request (junto do
  // lead_form_submit).
  var PRODUTOS = {
    manager: { product_name: "GO Manager", product_category: "software" },
    balcao: { product_name: "GO Balcão", product_category: "marketplace" },
    educacao: { product_name: "GO Educação", product_category: "curso" },
    passagens: { product_name: "GO Passagens", product_category: "viagem" }
  };
  var NOSSOS = /(^|\.)(gonorte\.com\.br|gomilhasx\.com)$/;
  var BUSCA = /(^|\.)(google|bing|yahoo|duckduckgo|ecosia|yandex|baidu|search\.brave|perplexity|chatgpt|openai)\./;
  var SOCIAL = /(^|\.)(instagram|facebook|fb|messenger|t|x|twitter|tiktok|youtube|youtu|linkedin|pinterest|threads|whatsapp|telegram|lnk)\.(com|me|co|net|be|bio)$|^l\.instagram\.com$|^lm\.facebook\.com$/;
  var PAGO = /^(cpc|ppc|paid|paid_?social|paidsocial|cpm|cpv|display|ads?|anuncio|patrocinado|sponsored|retargeting)$/i;
  var REFERENCIA = /^(referral|referencia|parceria|parceiro|afiliado|affiliate|indicacao)$/i;

  var debug = false;
  try {
    if (/[?&]gt_debug=1/.test(location.search)) sessionStorage.setItem("gt_debug", "1");
    debug = sessionStorage.getItem("gt_debug") === "1";
  } catch (e) {}
  function log() { if (debug && window.console) console.log.apply(console, ["[GO Tracker]"].concat([].slice.call(arguments))); }

  // ---------- permissão (aviso de cookies: window.gnConsent e o evento "gn:consent", de assets/consentimento.js) ----------
  function consentimento() {
    var c = window.gnConsent;
    if (c && typeof c.a === "boolean") return c;
    try { // outro produto ainda sem o aviso novo: lê a escolha gravada pelo site
      var m = document.cookie.match(/(?:^|;\s*)gn_consent=([^;]*)/), j = JSON.parse(localStorage.getItem("gn_consent") || (m ? decodeURIComponent(m[1]) : "null"));
      if (j && typeof j.a === "boolean") return { a: j.a, m: !!j.m, conhecido: true };
    } catch (e) {}
    return { a: false, m: false, conhecido: false };
  }

  // ---------- origem ----------
  function corta(v) { return v ? String(v).slice(0, 100) : ""; }
  function dominioCookie() { return /(^|\.)gonorte\.com\.br$/.test(location.hostname) ? "; domain=.gonorte.com.br" : ""; }
  function lerCookie() {
    var m = document.cookie.match(/(?:^|;\s*)gn_src=([^;]*)/);
    if (!m) return null;
    try { var o = JSON.parse(decodeURIComponent(m[1])); return o && o.v === V ? o : null; } catch (e) { return null; }
  }
  function lerSessao() { try { var o = JSON.parse(sessionStorage.getItem(COOKIE) || "null"); return o && o.v === V ? o : null; } catch (e) { return null; } }
  function gravarOrigem(o) {
    var c = consentimento(), txt = JSON.stringify(o);
    try { sessionStorage.setItem(COOKIE, txt); } catch (e) {}
    if (c.a || c.m) {
      var guardar = o;
      if (!c.m && o.ck) { guardar = JSON.parse(txt); delete guardar.ck; }
      document.cookie = COOKIE + "=" + encodeURIComponent(JSON.stringify(guardar)) + "; Max-Age=" + DIAS * 86400 + "; Path=/; SameSite=Lax" +
        dominioCookie() + (location.protocol === "https:" ? "; Secure" : "");
    }
  }
  function apagarCookie() {
    document.cookie = COOKIE + "=; Max-Age=0; Path=/" + dominioCookie();
    document.cookie = COOKIE + "=; Max-Age=0; Path=/";
  }

  // Toque desta visita: utm_* da URL; sem utm, o domínio de quem mandou; nada disso: direta (não sobrescreve o último toque)
  function toqueAtual() {
    var q = new URLSearchParams(location.search), t = { s: corta(q.get("utm_source")), m: corta(q.get("utm_medium")),
      c: corta(q.get("utm_campaign")), n: corta(q.get("utm_content")), k: corta(q.get("utm_term")) };
    var ref = "";
    try { ref = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, "") : ""; } catch (e) {}
    if (NOSSOS.test(ref)) ref = "";
    if (t.s && NOSSOS.test(t.s.replace(/^www\./, ""))) t.s = t.m = ""; // link interno entre produtos: não é origem
    var clique = q.get("gclid") || q.get("wbraid") || q.get("gbraid") ? "g" : q.get("fbclid") ? "f" : q.get("ttclid") ? "t" : q.get("msclkid") ? "b" : "";
    if (!t.s && !ref && !clique) return null;
    if (!t.s) {
      if (clique) { t.s = { g: "google", f: "meta", t: "tiktok", b: "bing" }[clique]; t.m = "cpc"; }
      else if (BUSCA.test(ref)) { t.s = ref.match(BUSCA)[2].replace("search.", ""); t.m = "organic"; }
      else if (SOCIAL.test(ref)) { t.s = ref; t.m = "social"; }
      else { t.s = ref; t.m = "referral"; }
    }
    t.ty = clique || PAGO.test(t.m) ? "paga" : REFERENCIA.test(t.m) ? "referencia" : "organica";
    t.r = ref; t.l = location.pathname.slice(0, 120); t.ts = Math.floor(Date.now() / 1000);
    Object.keys(t).forEach(function (k) { if (t[k] === "") delete t[k]; });
    return t;
  }
  function idsDeClique() {
    var q = new URLSearchParams(location.search), ck = {};
    ["gclid", "fbclid", "ttclid"].forEach(function (k) { if (q.get(k)) ck[k] = corta(q.get(k)); });
    return Object.keys(ck).length ? ck : null;
  }

  var origem = lerCookie() || lerSessao() || { v: V };
  // Visitante: id aleatório (sem relação com a pessoa) para o GO Leads juntar as visitas de um mesmo navegador. Fica junto
  // da origem (cookie com permissão; sem ela, só na aba) e vai só ao coletor próprio, nunca ao dataLayer nem aos pixels.
  if (!origem.vid) origem.vid = id();
  (function atualizar() {
    var t = toqueAtual(), c = consentimento();
    if (t) { if (!origem.ft) origem.ft = t; origem.lt = t; }
    else if (!origem.ft) origem.ft = origem.lt = { s: "(direct)", m: "(none)", ty: "direta", l: location.pathname.slice(0, 120), ts: Math.floor(Date.now() / 1000) };
    var ck = idsDeClique();
    if (ck && c.m) { ck.ts = Math.floor(Date.now() / 1000); origem.ck = ck; }
    gravarOrigem(origem);
  })();

  // Código do lead do GO Leads (?glr= dos links das DMs): guardado por 30 dias, como faz o assets/lead.js do site
  (function guardarGlr() {
    try {
      var g = (new URLSearchParams(location.search).get("glr") || "").toUpperCase();
      if (/^[2-9A-HJ-NP-Z]{8}$/.test(g)) localStorage.setItem("gonorte_glr", JSON.stringify({ c: g, t: Date.now() }));
    } catch (e) {}
  })();
  function leadId() {
    try { var s = JSON.parse(localStorage.getItem("gonorte_glr") || "null"); return s && /^[2-9A-HJ-NP-Z]{8}$/.test(s.c) && Date.now() - s.t < 30 * 864e5 ? s.c : ""; } catch (e) { return ""; }
  }

  // ---------- página ----------
  function tipoDePagina() {
    var meta = document.querySelector('meta[name="gt-page-type"]');
    if (meta && meta.content) return meta.content;
    var p = location.pathname;
    if (p === "/" || p === "/index.html") return "home";
    if (/^\/blog\/?$/.test(p)) return "blog_index";
    if (/^\/blog\/./.test(p)) return "blog_post";
    if (/^\/(calculadora|simulador|conversor|planilha|carteira)-|^\/cartoes\//.test(p)) return "ferramenta";
    if (/^\/(para-agencias|para-milheiros|para-viajantes|planos|gestao-de-milhas|controle-de-milhas|go-whats)\//.test(p)) return "produto";
    if (/^\/(comprar-milhas|vender-milhas|viagens-em-grupo|checklist-passagem|comecar-com-milhas|links)\//.test(p)) return "landing";
    if (/^\/contato\//.test(p)) return "contato";
    if (/privacidade|termos|politica/.test(p)) return "legal";
    return "conteudo";
  }
  function produtoDaPagina() {
    var meta = document.querySelector('meta[name="gt-product"]'), p = location.pathname;
    var chave = meta && meta.content ? meta.content :
      /^\/(para-agencias|gestao-de-milhas|controle-de-milhas|planos)\//.test(p) ? "manager" :
      /^\/(comprar-milhas|vender-milhas|para-milheiros)\//.test(p) ? "balcao" :
      /^\/viagens-em-grupo\//.test(p) ? "passagens" : "";
    return PRODUTOS[chave] || null;
  }
  var PAGE_TYPE = tipoDePagina();

  function comuns(extra) {
    var lt = origem.lt || {}, prod = produtoDaPagina() || {};
    var p = {
      event_id: id(), page_location: location.origin + location.pathname, page_title: document.title.slice(0, 120), page_type: PAGE_TYPE,
      utm_source: lt.s || null, utm_medium: lt.m || null, utm_campaign: lt.c || null, utm_content: lt.n || null, utm_term: lt.k || null,
      traffic_type: lt.ty || null, first_source: ft().s || null, first_medium: ft().m || null,
      product_name: prod.product_name || null, product_category: prod.product_category || null, lead_id: leadId() || null
    };
    EXTRAS.forEach(function (k) { p[k] = null; });
    if (extra) Object.keys(extra).forEach(function (k) {
      if (k in p && k !== "event_id" && extra[k] !== undefined) p[k] = typeof extra[k] === "string" ? extra[k].slice(0, 120) : extra[k];
    });
    return p;
  }
  function ft() { return origem.ft || {}; }
  function id() {
    try { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
    return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
  }

  // ---------- entrega ----------
  var fila = [], liberado = false, recusou = false;
  // Sem permissão: só ao coletor próprio, anônimo (veja o item 4 do cabeçalho). Nada vai ao dataLayer nem aos pixels.
  var ANONIMO_FORA = ["visitor_id", "lead_id", "first_source", "first_medium", "page_title", "link_url"];
  function entregarAnonimo(ev) {
    var url = cfg("endpoint");
    if (!url || !navigator.sendBeacon) return;
    var corpo = {}; Object.keys(ev).forEach(function (k) { if (ANONIMO_FORA.indexOf(k) < 0) corpo[k] = ev[k]; });
    corpo.visitor_id = "s-" + origem.vid;
    try { navigator.sendBeacon(url, new Blob([JSON.stringify(corpo)], { type: "text/plain" })); } catch (e) {}
  }
  function esvaziarAnonimo() { if (!liberado) while (fila.length) entregarAnonimo(fila.shift()); }
  function entregar(ev) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(ev);
    var nome = META[ev.event];
    if (nome && typeof window.fbq === "function" && consentimento().m) {
      var dados = { content_name: ev.product_name || ev.form_id || ev.event, content_category: ev.product_category || ev.page_type };
      if (typeof ev.value === "number") { dados.value = ev.value; dados.currency = ev.currency || "BRL"; }
      window.fbq("track", nome, dados, { eventID: ev.event_id });
    }
    var url = cfg("endpoint");
    if (url && navigator.sendBeacon) { // coletor próprio (GO Leads, POST /api/t): só nome, página, origem, produto e visitante
      var corpo = {}; Object.keys(ev).forEach(function (k) { if (k !== "page_title" && k !== "link_url") corpo[k] = ev[k]; });
      corpo.visitor_id = origem.vid;
      var ids = idsParaServidor();
      if (ids) corpo.ids = ids;
      try { navigator.sendBeacon(url, new Blob([JSON.stringify(corpo)], { type: "text/plain" })); } catch (e) {}
    }
  }
  // D-053 do GO Leads: identificadores para avisar o GA4 e a Meta pelo servidor quando o lead fica qualificado ou compra.
  // Só ao coletor próprio e só com permissão: o client id do GA (cookie _ga) com "Analíticos"; os cookies _fbp/_fbc da
  // Meta e os ids de clique (gclid, ttclid) com "Marketing". Nenhum dado pessoal.
  function lerCookie(n) { var m = document.cookie.match(new RegExp("(?:^|; )" + n + "=([^;]*)")); return m ? decodeURIComponent(m[1]) : ""; }
  function idsParaServidor() {
    var c = consentimento(), ids = {};
    if (c.a) { var ga = lerCookie("_ga").match(/^GA\d\.\d\.(\d+\.\d+)$/); if (ga) ids.ga = ga[1]; }
    if (c.m) {
      var fbp = lerCookie("_fbp"), fbc = lerCookie("_fbc"), ck = origem.ck || {};
      if (fbp) ids.fbp = fbp;
      if (fbc) ids.fbc = fbc; else if (ck.fbclid) ids.fbc = "fb.1." + ((ck.ts || Math.floor(Date.now() / 1000)) * 1000) + "." + ck.fbclid;
      if (ck.gclid) ids.gclid = ck.gclid;
      if (ck.ttclid) ids.ttclid = ck.ttclid;
    }
    return Object.keys(ids).length ? ids : null;
  }
  function cfg(k) { return (window.GT_CONFIG && window.GT_CONFIG[k]) || (SCRIPT && SCRIPT.getAttribute("data-" + k)) || ""; }
  function liberar() {
    var c = consentimento();
    if (c.a || c.m) {
      liberado = true;
      var ck = c.m && idsDeClique(); // aceitou depois de a página abrir: o id do clique do anúncio ainda está na URL
      if (ck) { ck.ts = Math.floor(Date.now() / 1000); origem.ck = ck; }
      gravarOrigem(origem);
      while (fila.length) entregar(fila.shift());
    } else if (window.gnConsent || c.conhecido) { // recusou (escolha conhecida): o cookie some e a fila vai anônima
      liberado = false;
      recusou = true;
      apagarCookie();
      esvaziarAnonimo();
    }
  }
  document.addEventListener("gn:consent", liberar);
  // Saiu da página (ou trocou de aba) sem escolher: o que está na fila vai anônimo; se aceitar depois, o resto vai completo
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") esvaziarAnonimo(); });
  addEventListener("pagehide", esvaziarAnonimo);

  var jaEnviado = {};
  function gt(nome, params, opcoes) {
    if (EVENTOS.indexOf(nome) < 0) { log("evento fora da lista, ignorado:", nome); return null; }
    var unico = opcoes && opcoes.once;
    if (unico) { if (jaEnviado[unico]) return null; jaEnviado[unico] = true; }
    var ev = comuns(params);
    ev.event = nome;
    log(nome, ev);
    if (liberado) entregar(ev); else if (recusou) entregarAnonimo(ev); else if (fila.length < MAX_FILA) fila.push(ev);
    return ev.event_id;
  }
  gt.v = V;
  gt.origem = function () { var o = JSON.parse(JSON.stringify(origem)); delete o.vid; return o; };
  // Origem para gravar com um formulário: último toque em utm_* (o mesmo formato que o resto do site já manda)
  gt.utm = function () {
    var lt = origem.lt || {}, u = {};
    [["s", "source"], ["m", "medium"], ["c", "campaign"], ["n", "content"], ["k", "term"]].forEach(function (p) { if (lt[p[0]] && lt.ty !== "direta") u[p[1]] = lt[p[0]]; });
    return u;
  };
  gt.referrer = function () { var lt = origem.lt || {}; return lt.r ? "https://" + lt.r : ""; };
  window.gt = gt;
  // Fila de quem chamou antes de o script carregar: window.gtq = [["evento", {...}], ...]
  if (Array.isArray(window.gtq)) window.gtq.forEach(function (a) { gt(a[0], a[1], a[2]); });

  // ---------- links: interesse, WhatsApp, telefone, e-mail, clique para fora ----------
  function produtoDoLink(u) {
    var h = u.hostname;
    if (/^manager\./.test(h) && NOSSOS.test(h)) return /^\/register/.test(u.pathname) ? ["manager_interest", "manager"] : null;
    if (/^balcao\./.test(h) && NOSSOS.test(h)) return ["balcao_interest", "balcao"];
    if (/^educacao\./.test(h) && NOSSOS.test(h)) return ["course_interest", "educacao"];
    if (/(^|\.)kiwify\.com\.br$/.test(h)) return ["checkout_started", "educacao"];
    return null;
  }
  var EXTRA_POR_PAGINA = { "/vender-milhas/": "supplier_interest", "/para-milheiros/": "milheiro_interest" };

  // Leva a origem real para o Manager, o Balcão e a GO Educação (antes em site-motion.js, só para o Manager e só na aba):
  // o link do site vem com utm_source=gonorte.com.br / site / botão; se a pessoa chegou de fora, os cinco utm_* passam a
  // ser os do último toque (o criativo do anúncio fica em utm_content; o botão continua no Umami e no evento, em cta).
  // Com "Marketing", o id do clique do anúncio (gclid, fbclid, ttclid) vai junto. O glr é do assets/lead.js.
  var UTM = [["s", "utm_source"], ["m", "utm_medium"], ["c", "utm_campaign"], ["k", "utm_term"], ["n", "utm_content"]];
  function levarOrigem(a) {
    try {
      if (!a || !a.href) return;
      var u = new URL(a.href), lt = origem.lt || {};
      if (!/^(manager|balcao|educacao)\./.test(u.hostname) || !NOSSOS.test(u.hostname)) return;
      if (u.searchParams.get("utm_source") !== "gonorte.com.br") return; // privacidade, termos, links com origem própria
      if (lt.ty && lt.ty !== "direta" && lt.s) UTM.forEach(function (p) { if (lt[p[0]]) u.searchParams.set(p[1], lt[p[0]]); else u.searchParams.delete(p[1]); });
      var c = consentimento();
      if (c.m && origem.ck) ["gclid", "fbclid", "ttclid"].forEach(function (k) { if (origem.ck[k] && !u.searchParams.has(k)) u.searchParams.set(k, origem.ck[k]); });
      if (u.toString() !== a.href) a.href = u.toString();
    } catch (e) {}
  }
  function levarOrigemEmTodos() { Array.prototype.forEach.call(document.querySelectorAll('a[href*="gonorte.com.br"],a[href*="gomilhasx.com"]'), levarOrigem); }
  ["pointerdown", "auxclick"].forEach(function (t) { // antes do clique e no clique do meio (nova aba)
    document.addEventListener(t, function (ev) { levarOrigem(ev.target && ev.target.closest ? ev.target.closest("a[href]") : null); }, true);
  });

  document.addEventListener("click", function (ev) {
    var a = ev.target && ev.target.closest && ev.target.closest("a[href]");
    if (!a) return;
    var href = a.getAttribute("href") || "", cta = a.getAttribute("data-gt-cta") || a.getAttribute("data-umami-event-botao") || a.getAttribute("data-lead") || null;
    var explicito = a.getAttribute("data-gt");
    if (/^tel:/i.test(href)) return gt("phone_click", { cta: cta, link_type: "tel" });
    if (/^mailto:/i.test(href)) return gt("email_click", { cta: cta, link_type: "mailto" });
    var u;
    try { u = new URL(a.href); } catch (e) { return; }
    var semQuery = u.origin + u.pathname;
    if (/^(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com)$/.test(u.hostname) || u.protocol === "whatsapp:") {
      gt("whatsapp_click", { cta: cta || (a.classList.contains("wa-float") ? "botao_flutuante" : null), link_domain: u.hostname, link_type: "whatsapp" });
    } else {
      var prod = produtoDoLink(u);
      // Dentro do próprio produto (ex.: a página de vendas do Balcão), link para a mesma página (#planos, #como) ou para
      // outra página que não é o pagamento (/membros, /privacidade) não é interesse: só conta o clique que abre o pagamento.
      if (prod && u.hostname === location.hostname && !/^\/(assinar|checkout)(\/|$)/.test(u.pathname)) prod = null;
      if (prod) {
        levarOrigem(a);
        var info = PRODUTOS[prod[1]];
        gt(prod[0], { product_name: info.product_name, product_category: info.product_category, cta: cta, link_url: semQuery, link_domain: u.hostname });
        var extra = EXTRA_POR_PAGINA[location.pathname];
        if (extra) gt(extra, { product_name: info.product_name, product_category: info.product_category, cta: cta });
      } else if (!NOSSOS.test(u.hostname) && /^https?:$/.test(u.protocol)) {
        gt("outbound_click", { cta: cta, link_url: semQuery, link_domain: u.hostname });
      }
    }
    if (explicito && EVENTOS.indexOf(explicito) >= 0) gt(explicito, { cta: cta, link_url: semQuery });
  }, true);

  // ---------- rolagem ----------
  var marcos = [25, 50, 75, 90], pedido = false;
  function medirRolagem() {
    pedido = false;
    var h = document.documentElement, total = h.scrollHeight - window.innerHeight;
    if (total <= 0) return;
    var pct = (window.scrollY || h.scrollTop) / total * 100;
    while (marcos.length && pct >= marcos[0]) { var m = marcos.shift(); gt("scroll", { percent_scrolled: m }); }
    if (!marcos.length) window.removeEventListener("scroll", aoRolar);
  }
  function aoRolar() { if (!pedido) { pedido = true; window.requestAnimationFrame(medirRolagem); } }
  window.addEventListener("scroll", aoRolar, { passive: true });

  // ---------- 1 minuto na página (fase 6) ----------
  // Conta só o tempo com a aba visível; aos 60 s sai engaged_minute, uma vez por página.
  var visivel = 0, relogio = setInterval(function () {
    if (document.visibilityState !== "visible") return;
    if (++visivel >= 60) { clearInterval(relogio); gt("engaged_minute"); }
  }, 1000);

  // ---------- vídeo (fase 6) ----------
  // <video> da própria página (evento play) e botões que carregam um vídeo só no clique (data-gt-video="nome").
  // Uma vez por vídeo por página. Nada do vídeo (tempo assistido, título) é enviado além do nome.
  function nomeVideo(el) { return el.getAttribute("data-gt-video") || el.id || "video"; }
  document.addEventListener("play", function (e) {
    var v = e.target;
    if (v && v.tagName === "VIDEO") gt("video_play", { cta: nomeVideo(v) }, { once: "video:" + nomeVideo(v) });
  }, true);
  document.addEventListener("click", function (e) {
    var el = e.target && e.target.closest ? e.target.closest("[data-gt-video]") : null;
    if (el && el.tagName !== "VIDEO") gt("video_play", { cta: nomeVideo(el) }, { once: "video:" + nomeVideo(el) });
  }, true);

  // ---------- formulários com data-gt-form="identificador" ----------
  function nomeForm(f) { return f.getAttribute("data-gt-form") || f.id || "formulario"; }
  function iniciarForms() {
    var forms = document.querySelectorAll("form[data-gt-form]");
    if (!forms.length) return;
    var obs = "IntersectionObserver" in window ? new IntersectionObserver(function (itens) {
      itens.forEach(function (it) {
        if (it.isIntersecting) { obs.unobserve(it.target); gt("lead_form_view", { form_id: nomeForm(it.target) }, { once: "v:" + nomeForm(it.target) }); }
      });
    }, { threshold: 0.4 }) : null;
    Array.prototype.forEach.call(forms, function (f) {
      if (obs) obs.observe(f);
      var comecou = function () { gt("lead_form_start", { form_id: nomeForm(f) }, { once: "s:" + nomeForm(f) }); };
      f.addEventListener("focusin", comecou);
      f.addEventListener("input", comecou);
      // Campos ocultos utm_* vazios recebem a origem do último toque (o formulário do checklist grava esses campos)
      var u = gt.utm();
      Object.keys(u).forEach(function (k) { var el = f.querySelector('input[type=hidden][name="utm_' + k + '"]'); if (el && !el.value) el.value = u[k]; });
    });
  }

  function iniciar() {
    iniciarForms();
    levarOrigemEmTodos();
    // Página de obrigado (body data-gt-submit="identificador"): o envio do formulário de página inteira conta aqui, uma vez por aba
    var ok = document.body && document.body.getAttribute("data-gt-submit");
    if (ok) {
      var chave = "gt-submit-" + ok, visto = false;
      try { visto = sessionStorage.getItem(chave) === "1"; sessionStorage.setItem(chave, "1"); } catch (e) {}
      if (!visto) gt("lead_form_submit", { form_id: ok });
    }
  }

  // page_view só quando a página aparece na tela: o Instagram e o Facebook carregam a página do anúncio por trás antes
  // do clique (e o navegador pode pré-renderizar). Sem isso, cada carregamento escondido virava um visitante a mais.
  function quandoVisivel(fn) {
    if (document.prerendering) { document.addEventListener("prerenderingchange", function () { quandoVisivel(fn); }, { once: true }); return; }
    if (document.visibilityState === "visible") { fn(); return; }
    var aoMostrar = function () {
      if (document.visibilityState !== "visible") return;
      document.removeEventListener("visibilitychange", aoMostrar);
      fn();
    };
    document.addEventListener("visibilitychange", aoMostrar);
  }
  quandoVisivel(function () { gt("page_view"); });
  liberar();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar); else iniciar();
})();
