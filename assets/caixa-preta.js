// "Quanto ficou na mesa?" (/para-agencias/): compara o lucro que a agência imaginava com o que sobrou depois da taxa do
// cartão e da comissão. A conta é feita no aparelho: os valores não são enviados, guardados nem medidos.
(function () {
  "use strict";
  var f = document.getElementById("caixa-preta"); if (!f) return;
  var saida = document.getElementById("cp-saida"), $ = function (s) { return saida.querySelector(s); };
  var brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  function num(v) {
    v = String(v).replace(/[^\d.,]/g, ""); if (!v) return 0;
    if (v.indexOf(",") >= 0) v = v.replace(/\./g, "").replace(",", "."); else if (/^\d{1,3}(\.\d{3})+$/.test(v)) v = v.replace(/\./g, "");
    return parseFloat(v) || 0;
  }
  function campo(n) { return num(f.elements[n].value); }
  function erro(n, t) { saida.hidden = true; var e = document.getElementById("cp-erro"); e.textContent = t; f.elements[n].setAttribute("aria-invalid", "true"); f.elements[n].focus(); }
  f.addEventListener("input", function (e) { e.target.removeAttribute("aria-invalid"); document.getElementById("cp-erro").textContent = ""; });
  f.addEventListener("submit", function (e) {
    e.preventDefault();
    var vendi = campo("vendi"), gastei = campo("gastei"), cartao = campo("cartao"), comissao = campo("comissao"), vezes = Math.floor(campo("vezes"));
    if (vendi <= 0) return erro("vendi", "Diga por quanto você vendeu a passagem.");
    if (gastei <= 0) return erro("gastei", "Diga quanto você gastou com milhas e taxas.");
    if (cartao >= 100) return erro("cartao", "A taxa do cartão é em %, menor que 100.");
    if (comissao >= 100) return erro("comissao", "A comissão é em %, menor que 100.");
    var achava = vendi - gastei, mesa = vendi * (cartao + comissao) / 100, real = achava - mesa, cent = Math.round(real * 100), pct = real / vendi * 100;
    $("[data-v=achava]").textContent = brl.format(achava); $("[data-v=mesa]").textContent = mesa ? "− " + brl.format(mesa) : brl.format(0); $("[data-v=real]").textContent = brl.format(real);
    var c = $(".cp-carimbo"), p = pct.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
    c.textContent = cent < 0 ? "PREJUÍZO" : cent === 0 ? "ZERO A ZERO" : "LUCRO " + p + "%"; c.className = "cp-carimbo " + (cent < 0 ? "ruim" : cent === 0 ? "meio" : "bom");
    $("[data-v=frase]").textContent = cent < 0 ? "Você pagou para o cliente viajar." : mesa > 0 ? "De cada R$ 100 que o cliente pagou, ficaram com você " + brl.format(pct) + "." : "Você não informou taxa de cartão nem comissão. Se teve alguma, preencha e refaça a conta.";
    $("[data-v=mes]").textContent = vezes > 1 && mesa > 0 ? "Repetindo " + vezes + " vezes no mês: " + brl.format(mesa * vezes) + " que não aparecem na conta de cabeça." : "";
    saida.hidden = false; c.style.animation = "none"; void c.offsetWidth; c.style.animation = "";
    saida.focus({ preventScroll: true }); saida.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  });
})();
