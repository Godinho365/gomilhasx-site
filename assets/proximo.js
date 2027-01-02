// Botão que acompanha no celular (.prox): aparece depois do topo e some quando já existe um botão principal, um formulário
// ou o rodapé na tela. Com data-trocar="#id", vira o segundo botão depois que a pessoa passa por aquela parte.
(function () {
  "use strict";
  var b = document.querySelector(".prox"); if (!b || !("IntersectionObserver" in window)) return;
  var visiveis = new Set(), um = b.children[0], dois = b.children[1], alvo = b.dataset.trocar && document.querySelector(b.dataset.trocar), pedido = false;
  function ver() {
    pedido = false; b.classList.toggle("on", scrollY > innerHeight * .7 && !visiveis.size);
    if (alvo && dois) { var passou = alvo.getBoundingClientRect().bottom < 0; um.hidden = passou; dois.hidden = !passou; }
  }
  var ob = new IntersectionObserver(function (es) { es.forEach(function (e) { visiveis[e.isIntersecting ? "add" : "delete"](e.target); }); ver(); });
  Array.prototype.forEach.call(document.querySelectorAll(".btn-primary, .btn-gold, .pcard, .cp, form, footer"), function (e) { if (!b.contains(e) && !e.closest("header, dialog, .menu-panel, #menu-site, [hidden]")) ob.observe(e); });
  addEventListener("scroll", function () { if (!pedido) { pedido = true; requestAnimationFrame(ver); } }, { passive: true }); ver();
})();
