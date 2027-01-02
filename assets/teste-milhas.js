// Teste "Descubra seu caminho nas milhas": na página /teste-de-milhas/ (#teste) e no modal da aula grátis (#aula-dlg, na
// página inicial: abre no clique em [data-aula] e, uma vez por aba, na saída ou na metade da página). As perguntas e o resultado ficam no navegador; só quem
// pede o passo a passo no WhatsApp, com a caixa marcada, manda nome, número e respostas para /api/teste-milhas (GO Leads).
// Os perfis são os mesmos do servidor (GO Leads, packages/domain/src/quiz-leads.ts).
(function () {
  "use strict";
  var dlg = document.getElementById("aula-dlg"); if (dlg && typeof dlg.showModal !== "function") dlg = null; // navegador antigo: os botões levam à página do teste
  var raiz = document.getElementById("teste") || (dlg && dlg.querySelector(".aula-corpo")); if (!raiz) return;
  var W = "https://wa.me/556131993455?text=";
  var AVIAO = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M2 10.5l8 1.2L6.5 4H9l6 8 5.2.3c1.2.1 1.8.7 1.8 1.2s-.6 1.100-1.800 1.200L15 15l-6 8H6.500L10 15.300l-8 1.200L.500 19H-1l1-5.500L-1 8H.500z" transform="translate(1 -1.500)"/></svg>';
  var P = {
    objetivo: { t: "O que você quer com as milhas?", o: [["viajar", "✈️", "Viajar pagando menos"], ["renda", "💰", "Ter uma renda extra"], ["negocio", "🏢", "Tenho agência ou já vendo"]] },
    momento: { t: "Onde você está hoje?", o: [["nunca", "🌱", "Nunca usei milhas"], ["parados", "📦", "Tenho pontos parados"], ["emiti", "🎫", "Já emiti passagem com milhas"], ["trabalho", "💼", "Trabalho com isso"]] },
    pagamento: { t: "Como você paga a maioria das compras?", s: "Dá para pontuar dos dois jeitos.", o: [["sem-cartao", "📱", "Pix, débito ou dinheiro"], ["cartao", "💳", "Cartão de crédito"], ["ambos", "🔀", "Um pouco de cada"]] },
    gastos: { t: "Onde você mais gasta no mês?", s: "Pode marcar mais de um.", m: 1, o: [["mercado", "🛒", "Mercado"], ["farmacia", "💊", "Farmácia"], ["combustivel", "⛽", "Combustível"], ["online", "📦", "Compras online"], ["contas", "🏠", "Contas da casa"]] },
    viagem: { t: "Quando quer fazer a próxima viagem?", o: [["ate-3-meses", "⏱️", "Em até 3 meses"], ["3-a-12-meses", "📅", "De 3 a 12 meses"], ["sem-data", "🌍", "Ainda sem data"]] },
    volume: { t: "Quantas emissões ou vendas você faz por mês?", o: [["ate-5", "🌱", "Até 5"], ["6-a-30", "📈", "De 6 a 30"], ["mais-de-30", "🚀", "Mais de 30"]] },
    controle: { t: "Como você controla custo e lucro hoje?", o: [["cabeca", "🧠", "De cabeça ou no caderno"], ["planilha", "📊", "Planilha"], ["sistema", "💻", "Já uso um sistema"]] },
    equipe: { t: "Quantas pessoas trabalham com você?", o: [["so-eu", "🙋", "Só eu"], ["2-a-5", "👥", "De 2 a 5"], ["mais-de-5", "🏬", "Mais de 5"]] },
    trava: { t: "O que mais te trava?", o: [["nao-sei-comecar", "🧭", "Não sei por onde começar"], ["medo-de-golpe", "🛡️", "Medo de cair em golpe"], ["falta-de-tempo", "⏳", "Falta de tempo"], ["nao-e-para-mim", "🤔", "Acho que não é para mim"]] },
    travaPro: { k: "trava", t: "O que mais te trava?", o: [["nao-sei-o-lucro", "📉", "Não sei quanto lucro"], ["perco-clientes", "💬", "Perco cliente por demora"], ["faltam-fornecedores", "🔎", "Faltam fornecedores"], ["falta-de-tempo", "⏳", "Falta de tempo"]] }
  };
  var GASTO = {
    mercado: "No mercado, veja se a rede participa de um programa e informe o CPF no caixa.",
    farmacia: "Na farmácia, confira se a rede dá pontos pelo CPF antes de pagar.",
    combustivel: "No posto, use o aplicativo de fidelidade da bandeira: alguns deixam trocar por milhas.",
    online: "Na compra online, entre na loja pelo site do programa de pontos. O mesmo produto pode render pontos.",
    contas: "Nas contas da casa, confira se o seu programa ou banco dá pontos no pagamento e se cobra taxa por isso."
  };
  var EDU = "https://educacao.gonorte.com.br/cursos/metodo-norte/", MAN = "https://manager.gonorte.com.br/register", BAL = "https://balcao.gonorte.com.br/";
  var R = {
    "sem-cartao": { d: "PRIMEIRA VIAGEM", t: "Dá para começar hoje, sem cartão de crédito", p: ["Faça o cadastro grátis em um programa de pontos e um de companhia aérea.", 0, "Não gaste a mais para pontuar: vale só o que você já ia comprar."], b: [["Ler o guia grátis", "/comecar-com-milhas/"], ["Aprender com aulas", EDU]] },
    comecando: { d: "PRIMEIRA VIAGEM", t: "Seus gastos do mês já podem virar pontos", p: ["Veja no aplicativo do banco se o seu cartão dá pontos e para onde eles vão.", 0, "Pague a fatura inteira: os juros do cartão costumam custar mais do que os pontos valem."], b: [["Ler o guia grátis", "/comecar-com-milhas/"], ["Comparar cartões", "/cartoes/"]] },
    "pontos-parados": { d: "PONTOS EM USO", t: "Você já tem pontos. Falta saber o que fazer com eles", p: ["Descubra quanto os seus pontos valem em reais.", "Espere uma transferência com bônus antes de mandar pontos do cartão para a companhia aérea.", "Compare a passagem em milhas com a em dinheiro antes de emitir."], b: [["Quanto valem meus pontos?", "/calculadora-valor-da-milha/"], ["Organizar tudo: 7 dias grátis", MAN]] },
    "viagem-proxima": { d: "EMBARQUE PRÓXIMO", t: "Para viajar logo, juntar do zero não dá tempo", p: ["Pesquise o preço da sua passagem em dinheiro e em milhas.", "Faça a conta com milhas compradas, já com as taxas. Se não compensar, pague em dinheiro.", "Se compensar, compre de vendedor com identidade conferida e com o pagamento intermediado."], b: [["Fazer a conta da passagem", "/calculadora-preco-passagem-milhas/"], ["Conhecer o GO Balcão", BAL + "?para=viajantes"]] },
    renda: { d: "NOVO NEGÓCIO", t: "Dá para trabalhar com milhas, mas sem promessa de ganho", p: ["Entenda primeiro as regras e os riscos: os programas podem bloquear contas de quem vende.", "Aprenda a calcular o custo do milheiro. É ele que diz se sobra lucro.", "Comece pequeno, com os pontos que você já tem."], b: [["Ler o guia antes de investir", "/comecar-com-milhas/"], ["Aprender com aulas", EDU]] },
    profissional: { d: "OPERAÇÃO NO LUCRO", t: "Seu próximo passo é enxergar o lucro de cada emissão", p: [1, "Calcule a margem antes de fechar, e não no fim do mês.", "Tenha mais de um fornecedor com identidade conferida, para não depender de grupo."], b: [["Ver o GO Manager", "/para-agencias/"], ["Ver o GO Balcão", BAL + "?para=agencias"]] }
  };
  var TRAVA = {
    "nao-sei-comecar": "Você não precisa saber tudo. Faça só o passo 1 hoje.",
    "medo-de-golpe": "Seu medo faz sentido, e dá para se proteger: nunca pague adiantado a desconhecido nem passe código de confirmação.",
    "falta-de-tempo": "O passo 1 leva poucos minutos. O resto entra na rotina de compras que você já tem.",
    "nao-e-para-mim": "Muita gente começa achando isso. Milhas não são só para quem tem cartão black.",
    "nao-sei-o-lucro": "Sem o custo do milheiro de cada CPF, o lucro é chute. Resolva isso primeiro.",
    "perco-clientes": "Quem responde primeiro costuma levar a venda. Um atendimento automático segura o cliente até você chegar.",
    "faltam-fornecedores": "Publicar o que você precisa e comparar propostas rende mais do que procurar um por um."
  };
  var CTRL = { cabeca: "Tire o controle da cabeça: registre cada compra e cada venda com o custo.", planilha: "Confira se a sua planilha recalcula o custo quando entra bônus. É aí que o lucro costuma sumir.", sistema: "Veja se o seu sistema mostra o custo por CPF e a margem antes da venda." };
  var a = {}, i = 0, id = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : "t-" + Date.now() + "-" + Math.random().toString(36).slice(2, 10);

  function ordem() { return a.objetivo === "negocio" || a.momento === "trabalho" ? ["objetivo", "momento", "volume", "controle", "equipe", "travaPro"] : ["objetivo", "momento", "pagamento", "gastos", "viagem", "trava"]; }
  function perfil() {
    if (a.objetivo === "negocio" || a.momento === "trabalho") return "profissional";
    if (a.objetivo === "renda") return "renda";
    if (a.viagem === "ate-3-meses") return "viagem-proxima";
    if (a.momento === "parados" || a.momento === "emiti") return "pontos-parados";
    return a.pagamento === "sem-cartao" ? "sem-cartao" : "comecando";
  }
  function respostas() { var r = {}; ordem().forEach(function (q) { var k = P[q].k || q; if (a[k] != null) r[k] = a[k]; }); return r; }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  // GO Tracker: só nomes da lista fechada dele e sem nenhuma resposta (só qual pergunta apareceu)
  var ja = {};
  function medir(ev, cta) {
    var k = ev + (cta || ""); if (ja[k]) return; ja[k] = 1;
    var d = { form_id: "teste_milhas" }; if (cta) d.cta = cta;
    try { if (window.gt) window.gt(ev, d); else (window.gtq = window.gtq || []).push([ev, d]); } catch (e) {}
  }

  function pergunta(foco) {
    var o = ordem(), q = P[o[i]], k = q.k || o[i]; raiz.textContent = "";
    var topo = el("div", "q-topo"); topo.appendChild(el("span", "q-num", "Pergunta " + (i + 1) + " de " + o.length));
    var pista = el("div", "q-pista"), cheio = el("i"), av = el("span", "q-aviao"); av.innerHTML = AVIAO; pista.setAttribute("aria-hidden", "true");
    pista.appendChild(cheio); pista.appendChild(av); topo.appendChild(pista); raiz.appendChild(topo);
    var pct = (i / o.length * 100) + "%"; requestAnimationFrame(function () { cheio.style.width = pct; av.style.left = pct; });
    var h = el("h2", "q-t", q.t); h.tabIndex = -1; h.id = "q-t"; raiz.appendChild(h);
    if (q.s) raiz.appendChild(el("p", "q-s", q.s));
    var g = el("div", "q-op"); g.setAttribute("role", "group"); g.setAttribute("aria-labelledby", "q-t");
    q.o.forEach(function (x) {
      var b = el("button", "q-b"); b.type = "button"; var em = el("span", "q-em", x[1]); em.setAttribute("aria-hidden", "true"); b.appendChild(em); b.appendChild(el("span", null, x[2]));
      var on = q.m ? (a[k] || []).indexOf(x[0]) >= 0 : a[k] === x[0]; b.setAttribute("aria-pressed", on ? "true" : "false");
      b.addEventListener("click", function () {
        if (q.m) { var l = (a[k] || []).slice(), n = l.indexOf(x[0]); if (n >= 0) l.splice(n, 1); else l.push(x[0]); a[k] = l; b.setAttribute("aria-pressed", n >= 0 ? "false" : "true"); return; }
        a[k] = x[0]; avancar();
      });
      g.appendChild(b); });
    raiz.appendChild(g);
    var nav = el("div", "q-nav");
    if (i > 0) { var v = el("button", "q-voltar", "← Voltar"); v.type = "button"; v.addEventListener("click", function () { i--; pergunta(true); }); nav.appendChild(v); }
    if (q.m) { var c = el("button", "btn btn-gold", "Continuar"); c.type = "button"; c.addEventListener("click", avancar); nav.appendChild(c); }
    if (!dlg || dlg.open) medir("quiz_step", (i + 1) + "-" + k);
    raiz.appendChild(nav); if (dlg) raiz.scrollTop = 0; if (foco) h.focus({ preventScroll: true });
  }
  function avancar() {
    if (i === 0) medir("lead_form_start");
    i++; if (i >= ordem().length) resultado(); else pergunta(true);
  }

  function resultado() {
    var k = perfil(), r = R[k]; raiz.textContent = "";
    var c = el("article", "passe"), cab = el("div", "passe-cab"); cab.appendChild(el("span", null, "GONORTE · CARTÃO DE EMBARQUE")); var v = el("span"); v.innerHTML = AVIAO; cab.appendChild(v); c.appendChild(cab);
    var corpo = el("div", "passe-corpo"); corpo.appendChild(el("small", null, "SEU DESTINO")); corpo.appendChild(el("strong", "passe-dest", r.d));
    var h = el("h2", "q-t", r.t); h.tabIndex = -1; corpo.appendChild(h);
    var ol = el("ol", "passos");
    r.p.forEach(function (x) {
      if (x === 0) { var g = (a.gastos || []).slice(0, 2); (g.length ? g : ["online"]).forEach(function (z) { ol.appendChild(el("li", null, GASTO[z])); }); return; }
      ol.appendChild(el("li", null, x === 1 ? CTRL[a.controle] || CTRL.planilha : x)); });
    corpo.appendChild(ol); if (TRAVA[a.trava]) corpo.appendChild(el("p", "passe-dica", TRAVA[a.trava]));
    var bs = el("div", "passe-bts"); r.b.forEach(function (x, n) { var l = el("a", n ? "btn btn-ghost" : "btn btn-primary", x[0]); l.href = x[1]; bs.appendChild(l); }); corpo.appendChild(bs);
    var f = formulario(k), tocou = false; f.elements.nome.addEventListener("input", function () { tocou = true; });
    // o nome do cartão já preenche o pedido da aula (até a pessoa mexer no campo)
    if (window.gnCartao) corpo.insertBefore(window.gnCartao(k, r.d, function (n) { if (!tocou) f.elements.nome.value = n; }), h);
    c.appendChild(corpo); raiz.appendChild(c); raiz.appendChild(f);
    var de = el("button", "q-voltar", "Refazer o teste"); de.type = "button"; de.addEventListener("click", function () { a = {}; i = 0; id = id.slice(0, 40) + "-" + Date.now().toString(36); pergunta(true); }); raiz.appendChild(de);
    h.focus({ preventScroll: true });
    if (dlg) raiz.scrollTop = 0; else raiz.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    medir("quiz_result");
  }

  function formulario(k) {
    var f = el("form", "q-form"); f.noValidate = true;
    f.innerHTML = (k === "profissional" ? '<h3>Agende uma conversa grátis sobre a sua operação</h3><p>São 20 minutos, só com você, sobre o que apareceu nas suas respostas.</p>' : '<h3>Agende sua primeira aula grátis</h3><p>São 20 minutos, só com você, para dar o primeiro passo com milhas.</p>') +
      '<label>Seu nome<input name="nome" type="text" autocomplete="name" maxlength="120" required></label>' +
      '<label>WhatsApp com DDD<input name="whatsapp" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="(61) 99999-9999" required></label>' +
      '<fieldset><legend>Que horário é melhor?</legend><div class="q-per"><label><input type="radio" name="aula" value="17h30-19h">17h30 às 19h</label><label><input type="radio" name="aula" value="depois-das-19h">Depois das 19h</label><label><input type="radio" name="aula" value="tanto-faz" checked>Tanto faz</label></div></fieldset>' +
      '<div class="q-mel" aria-hidden="true"><label>Site<input name="site" type="text" tabindex="-1" autocomplete="off"></label></div>' +
      '<label class="q-ok"><input name="autoriza" type="checkbox" required><span>Autorizo a GONORTE a me chamar no WhatsApp para marcar a aula e falar dos produtos da GONORTE. Posso pedir para parar quando quiser.</span></label>' +
      '<p class="q-erro" role="alert" hidden></p><button class="btn btn-gold" type="submit">Quero agendar</button>' +
      '<p class="q-lgpd">Usamos os seus dados só para marcar a aula e para essa conversa. Veja a <a href="https://manager.gonorte.com.br/privacidade">Política de Privacidade</a>.</p>';
    var erro = f.querySelector(".q-erro"), bt = f.querySelector("button");
    function falha(t, campo) { erro.textContent = t; erro.hidden = false; bt.disabled = false; bt.textContent = "Quero agendar"; if (campo) f.elements[campo].focus(); }
    f.addEventListener("submit", function (ev) {
      ev.preventDefault(); erro.hidden = true;
      var nome = f.elements.nome.value.trim(), zap = f.elements.whatsapp.value.replace(/\D/g, "");
      if (nome.length < 2) return falha("Informe o seu nome.", "nome");
      if (zap.length < 10 || zap.length > 13) return falha("Confira o WhatsApp: informe o DDD e o número.", "whatsapp");
      if (!f.elements.autoriza.checked) return falha("Marque a autorização para a gente poder te chamar.", "autoriza");
      bt.disabled = true; bt.textContent = "Enviando...";
      var q = new URLSearchParams(location.search), u = {}, tem = false, ref = null;
      ["source", "medium", "campaign", "content", "term"].forEach(function (n) { var v = q.get("utm_" + n); if (v) { u[n] = v.slice(0, 120); tem = true; } });
      try { ref = (JSON.parse(localStorage.getItem("gonorte_glr") || "null") || {}).c || null; } catch (e) {}
      fetch("/api/teste-milhas", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "omit",
        body: JSON.stringify({ id: id, nome: nome, whatsapp: f.elements.whatsapp.value, autoriza: true, respostas: respostas(), aula: f.elements.aula.value, pagina: location.origin + location.pathname,
          referrer: (document.referrer || "").split(/[?#]/)[0].slice(0, 300) || null, utm: tem ? u : null, leadRef: ref, site: f.elements.site.value }) })
        .then(function (r) {
          if (r.status === 400) return r.json().catch(function () { return {}; }).then(function (b) { falha(b.campo === "whatsapp" ? "Confira o WhatsApp: informe o DDD e o número." : "Confira os dados e tente de novo.", b.campo === "whatsapp" ? "whatsapp" : null); });
          if (r.status === 429) return falha("Muitos envios seguidos. Espere alguns minutos e tente de novo.");
          if (!r.ok) throw new Error("envio");
          medir("lead_form_submit");
          var ok = el("div", "q-form q-fim"); ok.setAttribute("role", "status"); ok.appendChild(el("h3", null, "Recebemos, " + nome.split(/\s+/)[0] + "!")); ok.appendChild(el("p", null, "Vamos te chamar no WhatsApp para combinar o dia, sempre depois das 17h30. Se preferir, comece a conversa agora."));
          var l = el("a", "btn btn-primary", "Abrir o WhatsApp"); l.href = W + encodeURIComponent("Olá! Fiz o teste de milhas no site e quero marcar a minha aula grátis."); l.target = "_blank"; l.rel = "noopener noreferrer"; ok.appendChild(l); f.replaceWith(ok);
        })
        .catch(function () { falha("Não deu para enviar agora. Tente de novo em instantes."); });
    });
    return f;
  }
  pergunta(false);
  if (!dlg) return;

  // ---------- modal ----------
  var VISTO = "gonorte_aula_vista", inicio = Date.now(), auto = true;
  try { if (sessionStorage.getItem(VISTO)) auto = false; } catch (e) {}
  function abrir(como) {
    if (dlg.open) return; auto = false; try { sessionStorage.setItem(VISTO, "1"); } catch (e) {}
    dlg.showModal(); document.documentElement.style.overflow = "hidden"; medir("lead_form_view", "modal-" + como); medir("quiz_step", "1-objetivo");
  }
  function sozinho(como) { // só depois de 15 s na página, uma vez por aba e sem outra janela aberta
    if (!auto || Date.now() - inicio < 15e3 || document.querySelector("dialog[open]")) return; abrir(como);
  }
  dlg.addEventListener("close", function () { document.documentElement.style.overflow = ""; });
  dlg.addEventListener("click", function (e) { if (e.target === dlg || (e.target.closest && e.target.closest(".aula-x"))) dlg.close(); });
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-aula]"); if (!b || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); abrir("botao");
  });
  document.addEventListener("mouseout", function (e) { if (!e.relatedTarget && e.clientY <= 0) sozinho("saida"); });
  addEventListener("scroll", function () { if (auto && (scrollY + innerHeight) / document.documentElement.scrollHeight > .5) sozinho("metade"); }, { passive: true });
})();
