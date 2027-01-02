// Cartão de embarque com o nome da pessoa (fim do teste de milhas). O nome vira letreiro no cartão e uma imagem de
// 1080x1920 para os stories, desenhada no próprio aparelho: nada é enviado nem guardado por este arquivo.
// Quem chama é assets/teste-milhas.js: window.gnCartao(perfil, destino, aoMudarNome) devolve o bloco pronto.
(function () {
  "use strict";
  var DE = { profissional: "PLANILHA", renda: "SOFÁ", "viagem-proxima": "ROTINA", "pontos-parados": "PONTOS PARADOS", "sem-cartao": "ROTINA", comecando: "ROTINA" };
  var CLASSE = { profissional: "COMANDO", renda: "EXPLORADOR", "viagem-proxima": "EMBARQUE JÁ", "pontos-parados": "DESPERTOU", "sem-cartao": "SEM CARTÃO BLACK", comecando: "PRIMEIRO VOO" };
  var LETRAS = "ABCDEFGHIJKLMNOPRSTUVZ", F = '"Stack Sans Headline", Inter, system-ui, sans-serif';
  var parado = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function limpo(v) { return v.replace(/[^\p{L}\p{M}' .-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 28); }
  function assento(n) { var s = 0; for (var i = 0; i < n.length; i++) s = (s * 31 + n.charCodeAt(i)) % 9973; return (s % 28 + 1) + "ABCDEF"[s % 6]; }

  function desenhar(nome, perfil, destino) {
    var c = document.createElement("canvas"), W = c.width = 1080, H = c.height = 1920, g = c.getContext("2d"), i, x, y;
    var fundo = g.createLinearGradient(0, 0, 0, H); fundo.addColorStop(0, "#071428"); fundo.addColorStop(.55, "#12355f"); fundo.addColorStop(1, "#0a1a33"); g.fillStyle = fundo; g.fillRect(0, 0, W, H);
    function brilho(bx, by, r, cor) { var b = g.createRadialGradient(bx, by, 0, bx, by, r); b.addColorStop(0, cor); b.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = b; g.fillRect(0, 0, W, H); }
    brilho(120, 260, 620, "rgba(43,179,163,.34)"); brilho(1000, 1640, 640, "rgba(217,164,65,.3)");
    g.fillStyle = "rgba(160,190,235,.16)"; for (x = 30; x < W; x += 44) for (y = 30; y < H; y += 44) { g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fill(); }
    g.strokeStyle = "rgba(217,164,65,.75)"; g.lineWidth = 4; g.setLineDash([4, 18]); g.lineCap = "round"; g.beginPath(); g.moveTo(90, 470); g.quadraticCurveTo(540, 110, 960, 330); g.stroke(); g.setLineDash([]);
    function aviao(ax, ay, e, rot, cor) { g.save(); g.translate(ax, ay); g.rotate(rot); g.scale(e, e); g.translate(-12, -12); g.fillStyle = cor; g.fill(new Path2D("M3 9l8 1.2L7.500 2.500H10l6 8 5.200.3c1.200.1 1.800.7 1.800 1.200s-.6 1.100-1.800 1.200L16 13.500l-6 8H7.500L11 13.800l-8 1.200L1.500 17.500H0L1 12 0 6.500h1.500z")); g.restore(); }
    aviao(970, 334, 5, .34, "#ffd98a");
    function txt(t, tx, ty, tam, cor, peso, max, alinhar) { g.textAlign = alinhar || "left"; g.fillStyle = cor; g.font = (peso || 600) + " " + tam + "px " + F; while (max && g.measureText(t).width > max && tam > 24) { tam -= 2; g.font = (peso || 600) + " " + tam + "px " + F; } g.fillText(t, tx, ty); }
    txt("Embarquei nas milhas.", 90, 600, 92, "#ffffff", 600, 900);
    function caixa(bx, by, bw, bh, r) { g.beginPath(); g.moveTo(bx + r, by); g.arcTo(bx + bw, by, bx + bw, by + bh, r); g.arcTo(bx + bw, by + bh, bx, by + bh, r); g.arcTo(bx, by + bh, bx, by, r); g.arcTo(bx, by, bx + bw, by, r); g.closePath(); }
    // bilhete
    g.save(); g.shadowColor = "rgba(0,0,0,.5)"; g.shadowBlur = 70; g.shadowOffsetY = 34; caixa(70, 690, 940, 860, 46); g.fillStyle = "#fff"; g.fill(); g.restore();
    g.save(); caixa(70, 690, 940, 860, 46); g.clip(); g.fillStyle = "#102442"; g.fillRect(70, 690, 940, 116); g.restore();
    txt("CARTÃO DE EMBARQUE", 122, 763, 34, "#ffd98a", 600); txt("GONORTE", 958, 763, 38, "#ffffff", 700, 0, "right");
    txt("PASSAGEIRO(A)", 122, 882, 28, "#6b7a90", 500); txt(nome.toUpperCase(), 122, 966, 82, "#102442", 700, 836);
    txt("DE", 122, 1066, 28, "#6b7a90", 500); txt(DE[perfil] || "ROTINA", 122, 1126, 50, "#102442", 600, 330);
    aviao(520, 1108, 2.6, 0, "#d9a441"); txt("PARA", 610, 1066, 28, "#6b7a90", 500); txt(destino, 610, 1126, 50, "#9c7224", 700, 350);
    [["DATA", new Date().toLocaleDateString("pt-BR"), 122], ["ASSENTO", assento(nome), 470], ["CLASSE", CLASSE[perfil] || "PRIMEIRO VOO", 660]].forEach(function (k) { txt(k[0], k[2], 1224, 26, "#6b7a90", 500); txt(k[1], k[2], 1276, 40, "#102442", 600, k[2] === 660 ? 300 : 300); });
    g.strokeStyle = "#cfd6df"; g.lineWidth = 4; g.setLineDash([16, 14]); g.beginPath(); g.moveTo(110, 1342); g.lineTo(970, 1342); g.stroke(); g.setLineDash([]);
    g.fillStyle = "#123258"; [70, 1010].forEach(function (cx) { g.beginPath(); g.arc(cx, 1342, 30, 0, 7); g.fill(); });
    g.fillStyle = "#102442"; x = 122; i = 0; while (x < 690) { var larg = [3, 7, 4, 10, 3, 5][(i * 5 + nome.length) % 6]; g.fillRect(x, 1390, larg, 108); x += larg + [5, 8, 4, 6][i % 4]; i++; }
    g.save(); g.translate(840, 1446); g.rotate(-.2); g.strokeStyle = "#1aa851"; g.lineWidth = 7; caixa(-122, -44, 244, 88, 16); g.stroke(); txt("LIBERADO", 0, 15, 42, "#1aa851", 700, 0, "center"); g.restore();
    txt("Descubra o seu destino em 1 minuto", 540, 1680, 44, "#ffffff", 600, 900, "center"); txt("gonorte.com.br/teste-de-milhas", 540, 1746, 40, "#ffd98a", 600, 900, "center"); txt("@somosgonorte", 540, 1806, 34, "#c9d6ea", 500, 0, "center");
    return c;
  }

  window.gnCartao = function (perfil, destino, aoMudar) {
    var b = el("div", "gn-cart"), lb = el("label", "gn-l"), inp = el("input"); inp.type = "text"; inp.maxLength = 28; inp.autocomplete = "given-name"; inp.placeholder = "Seu nome"; inp.enterKeyHint = "done";
    lb.appendChild(el("span", null, "Passageiro(a): imprima o seu nome no cartão")); lb.appendChild(inp);
    var let_ = el("p", "gn-nome"), bts = el("div", "gn-bts"), st = el("button", "btn btn-gold", "Postar nos stories"), bx = el("button", "btn btn-ghost", "Baixar imagem"), av = el("p", "gn-aviso"), t, anima = 0, feito = null;
    let_.setAttribute("aria-hidden", "true"); st.type = bx.type = "button"; av.setAttribute("role", "status"); bts.appendChild(st); bts.appendChild(bx); bts.hidden = true;
    b.appendChild(lb); b.appendChild(let_); b.appendChild(bts); b.appendChild(av);
    function imprimir(n) {
      var f = n.toUpperCase(), meu = ++anima, t0 = 0; if (!f) { let_.textContent = ""; return; } if (parado) { let_.textContent = f; return; }
      requestAnimationFrame(function q(a) { if (meu !== anima) return; t0 = t0 || a; var p = (a - t0) / (260 + f.length * 34), s = ""; for (var i = 0; i < f.length; i++) s += p * f.length > i || f[i] === " " ? f[i] : LETRAS[(Math.floor(a / 50) + i * 5) % LETRAS.length]; let_.textContent = p >= 1 ? f : s; if (p < 1) requestAnimationFrame(q); });
    }
    inp.addEventListener("input", function () { clearTimeout(t); var n = limpo(inp.value); bts.hidden = n.length < 2; av.textContent = ""; aoMudar(n); feito = null; t = setTimeout(function () { imprimir(n); if (n.length > 1) arquivo().then(function (f) { if (limpo(inp.value) === n) feito = f; }).catch(function () {}); }, 260); });
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); inp.blur(); } });
    function arquivo() {
      var n = limpo(inp.value), pronto = document.fonts && document.fonts.load ? Promise.all(["600 40px " + F, "700 40px " + F].map(function (x) { return document.fonts.load(x, "Aç"); })).catch(function () {}) : Promise.resolve();
      return pronto.then(function () { return new Promise(function (ok, ruim) { desenhar(n, perfil, destino).toBlob(function (bl) { bl ? ok(new File([bl], "cartao-de-embarque-gonorte.png", { type: "image/png" })) : ruim(new Error("imagem")); }, "image/png"); }); });
    }
    function baixar(f) { var u = URL.createObjectURL(f), l = el("a"); l.href = u; l.download = f.name; document.body.appendChild(l); l.click(); l.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 20000); av.textContent = "Imagem salva. Agora é só postar e marcar @somosgonorte."; }
    function falhou() { av.textContent = "Não deu para criar a imagem neste navegador. Tire um print do cartão."; }
    bx.addEventListener("click", function () { arquivo().then(baixar).catch(falhou); });
    st.addEventListener("click", function () {
      // a imagem já fica pronta enquanto a pessoa digita: o iPhone só abre o compartilhamento logo depois do toque
      function mandar(f) {
        if (navigator.canShare && navigator.canShare({ files: [f] })) return navigator.share({ files: [f] }).catch(function (e) { if (e.name !== "AbortError") baixar(f); });
        baixar(f);
      }
      if (feito) mandar(feito); else arquivo().then(mandar).catch(falhou);
    });
    return b;
  };
})();
