"""Páginas de cada cartão do comparador (/cartoes/<id>/), geradas de _fontes/dados/cartoes.json (os mesmos dados do
comparador, levantados nos sites oficiais). Usado por gerar_site.py: pagina_cartao(cartao, todos, site, trilha)."""
from __future__ import annotations

import html

CONFERIDO = "Dados do site oficial, conferidos em dezembro de 2026."


def brl(v: float) -> str:
    return "R$ " + f"{v:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".").removesuffix(",00")


def pts(v) -> str:
    if v is None:
        return "não informado"
    return f"{v:g}".replace(".", ",") + (" ponto" if v == 1 else " pontos")


def anuidade(c: dict, curta: bool = False) -> str:
    if c["anuidade_ano"] == 0:
        return "sem anuidade" if curta else "Sem anuidade"
    if c["anuidade_ano"] is None:
        return "anuidade não informada"
    return brl(c["anuidade_ano"]) + ("/ano" if curta else " por ano")


def nome_curto(c: dict) -> str:
    return c["nome"].split(" (")[0].strip()


def comparacao(c: dict, todos: list[dict]) -> str:
    """Parágrafo próprio de cada cartão, calculado só com os dados do comparador (posição em pontos e anuidade)."""
    nome = nome_curto(c)
    frases = []
    com_pts = [o for o in todos if o["pontos_nacional"] is not None]
    if c["pontos_nacional"] is not None:
        acima = sum(1 for o in com_pts if o["pontos_nacional"] > c["pontos_nacional"])
        empate = sum(1 for o in com_pts if o["pontos_nacional"] == c["pontos_nacional"]) - 1
        frases.append(f"Em pontos por dólar no Brasil, o {nome} fica em {acima + 1}º lugar entre os {len(com_pts)} cartões do comparador que informam a pontuação"
                      + (f", empatado com outros {empate}" if empate > 1 else ", empatado com outro" if empate == 1 else "") + ".")
    com_anu = [o for o in todos if o["anuidade_ano"] is not None]
    if c["anuidade_ano"] == 0:
        gratis = sum(1 for o in com_anu if o["anuidade_ano"] == 0)
        frases.append(f"É um dos {gratis} cartões sem anuidade da lista.")
    elif c["anuidade_ano"] is not None:
        mais_caros = sum(1 for o in com_anu if o["anuidade_ano"] > c["anuidade_ano"])
        frases.append(f"A anuidade de {brl(c['anuidade_ano'])} é menor que a de {mais_caros} dos {len(com_anu)} cartões com anuidade informada.")
    prog = c["programa"]
    if prog and prog != "Sem pontos":
        mesmos = [o for o in todos if o["programa"] == prog and o["id"] != c["id"]]
        if mesmos:
            nomes = ", ".join(nome_curto(o) for o in mesmos[:3]) + (" e outros" if len(mesmos) > 3 else "")
            frases.append(f"Outros {len(mesmos)} cartões do comparador também levam pontos para o {prog}: {nomes}." if len(mesmos) > 1
                          else f"Outro cartão do comparador também leva pontos para o {prog}: {nomes}.")
    if c["pontos_nacional"]:
        ano = round(5000 * 12 / 5.5 * c["pontos_nacional"])
        ano_txt = f"{ano:,}".replace(",", ".")
        frases.append(f"Exemplo de conta: com R$ 5.000 por mês em compras no Brasil e o dólar a R$ 5,50, são cerca de "
                      f"{ano_txt} pontos por ano, sem contar bônus e promoções.")
    return " ".join(frases)


def pagina_cartao(c: dict, todos: list[dict], site: str, trilha) -> tuple[dict, str, list[dict]]:
    e = lambda t: html.escape(str(t), quote=True)
    nome = nome_curto(c)
    caminho = f"/cartoes/{c['id']}/"

    # O Google corta o título por volta de 60 caracteres: fica a primeira opção que cabe (o assunto antes da marca)
    # anuidade primeiro: é o que mais se busca junto com o nome do cartão (Search Console, dez/2026)
    opcoes = ([f"{nome}: anuidade, pontos e sala VIP | GONORTE", f"{nome}: anuidade, pontos e sala VIP"] if c["salas_vip"] else []) + [
        f"{nome}: anuidade e pontos | GONORTE", f"{nome}: anuidade e pontos", f"{nome} | GONORTE", nome]
    titulo = next((t for t in opcoes if len(t) <= 60), nome)
    anu = ("sem anuidade" if c["anuidade_ano"] == 0 else
           f"anuidade de {brl(c['anuidade_ano'])} por ano" if c["anuidade_ano"] is not None else "anuidade não informada")
    if c["pontos_nacional"] is not None:
        ptxt = f"{pts(c['pontos_nacional'])} por dólar no Brasil"
    elif c["programa"] == "Sem pontos":
        ptxt = "não acumula pontos"
    elif (c["programa"] or "").lower().startswith("cashback"):
        ptxt = (c["programa"] or "").replace("Cashback", "cashback")
    else:
        ptxt = f"pontos no {c['programa']}, por real gasto" if "real" in (c.get("pontos_obs") or "").lower() else f"pontos no {c['programa']}"
    resumo = f"{nome}: {ptxt}, {anu}" + (", com sala VIP" if c["salas_vip"] else "") + "."
    descricao = f"{resumo} {CONFERIDO}"
    if len(descricao) > 158:
        descricao = f"{nome}: {ptxt} e {anu}. {CONFERIDO}"

    linhas = [("Banco", c["banco"]),
              ("Bandeira", (c["bandeira"] or "") + (" " + c["variante"] if c.get("variante") else "")),
              ("Programa de pontos", c["programa"] or "não informado"),
              ("Pontos por dólar no Brasil", pts(c["pontos_nacional"])),
              ("Pontos por dólar no exterior", pts(c["pontos_internacional"])),
              ("Anuidade", anuidade(c)),
              ("Isenção da anuidade", c["anuidade_isencao"] or "não informada"),
              ("Salas VIP", c["salas_vip"] or "não informado"),
              ("Adicionais grátis", str(c["adicionais_gratis"]) if c["adicionais_gratis"] is not None else "não informado")]
    if c.get("renda_minima"):
        linhas.append(("Renda mínima", brl(c["renda_minima"]) + " por mês"))
    if c.get("pontos_obs"):
        linhas.append(("Como pontua", c["pontos_obs"]))
    if c.get("observacoes"):
        linhas.append(("Observação", c["observacoes"]))
    tabela = "\n".join(f'          <tr><th scope="row">{e(k)}</th><td>{e(v)}</td></tr>' for k, v in linhas)
    fontes = " · ".join(f'<a href="{e(u)}" target="_blank" rel="noopener nofollow">fonte {i}</a>'
                        for i, u in enumerate(c.get("fontes") or [], 1)) or "—"

    # parecidos: mesmo programa primeiro, depois anuidade mais próxima
    def distancia(o: dict):
        a, b = o["anuidade_ano"], c["anuidade_ano"]
        return (0 if o["programa"] == c["programa"] else 1, abs(a - b) if a is not None and b is not None else 10 ** 6)
    parecidos = sorted((o for o in todos if o["id"] != c["id"]), key=distancia)[:4]
    i = next(k for k, o in enumerate(todos) if o["id"] == c["id"])
    anel = (todos[(i + 1) % len(todos)], todos[(i - 1) % len(todos)])
    parecidos += [o for o in anel if o not in parecidos]
    cards = "\n".join(
        f'      <a class="contact gx-card" href="/cartoes/{o["id"]}/"><span><b>{e(nome_curto(o))}</b>'
        f'<small>{e(o["banco"])} · {e(o["programa"] or "")} · {pts(o["pontos_nacional"])} por US$ no Brasil · {anuidade(o, curta=True)}</small></span></a>'
        for o in parecidos)

    faq = [
        (f"Quantos pontos o {nome} dá por dólar?",
         (f"No Brasil, {pts(c['pontos_nacional'])} por US$ 1 gasto"
          + (f"; no exterior, {pts(c['pontos_internacional'])}" if c["pontos_internacional"] is not None else "") + "."
          if c["pontos_nacional"] is not None else "O site oficial não informa a pontuação por dólar.")
         + (f" {c['pontos_obs']}" if c.get("pontos_obs") else "")),
        (f"Qual é a anuidade do {nome}?",
         ("Não tem anuidade." if c["anuidade_ano"] == 0 else
          f"{brl(c['anuidade_ano'])} por ano, pelo preço cheio." if c["anuidade_ano"] is not None else "O site oficial não informa a anuidade.")
         + (f" Isenção: {c['anuidade_isencao']}" if c.get("anuidade_isencao") else "")),
        (f"O {nome} dá acesso a sala VIP?", c["salas_vip"] or "O site oficial não informa acesso a sala VIP para este cartão."),
        (f"Para onde vão os pontos do {nome}?",
         f"Para o programa {c['programa']}." if c["programa"] and c["programa"] != "Sem pontos" else "Este cartão não acumula pontos nem milhas."),
    ]
    faq_html = "\n".join(f'      <details class="gx-faq"><summary>{e(q)}</summary><p>{e(a)}</p></details>' for q, a in faq)

    simulador = ""
    if c["pontos_nacional"]:
        simulador = """
<section class="sec" style="padding-top:0" aria-labelledby="rende-titulo">
  <div class="wrap" style="max-width:820px">
    <h2 id="rende-titulo" class="h2 center" style="font-size:clamp(22px,3vw,30px)">Quantos pontos ele rende com o seu gasto</h2>
    <div style="display:flex;flex-wrap:wrap;gap:10px 16px;align-items:end;margin-top:18px;padding:16px;border-radius:16px;background:var(--off)">
      <label style="display:flex;flex-direction:column;gap:4px;font-size:13px;color:var(--muted)">Gasto no cartão por mês (R$)<input id="ct-gasto" inputmode="decimal" placeholder="5.000" autocomplete="off" style="font:inherit;font-size:15px;width:160px;padding:9px 10px;border:1px solid var(--line);border-radius:10px;background:#fff"></label>
      <label style="display:flex;flex-direction:column;gap:4px;font-size:13px;color:var(--muted)">Cotação do dólar (R$)<input id="ct-dolar" inputmode="decimal" value="5,50" autocomplete="off" style="font:inherit;font-size:15px;width:120px;padding:9px 10px;border:1px solid var(--line);border-radius:10px;background:#fff"></label>
      <p style="margin:0;font-size:16px;color:var(--ink)" aria-live="polite"><b id="ct-ano">&mdash;</b> pontos por ano em compras no Brasil</p>
    </div>
  </div>
</section>
<script>
(function () {
  var P = %s;
  function num(v) { v = String(v || "").trim().replace(/\\s|R\\$/g, ""); if (!v) return NaN; if (v.indexOf(",") >= 0) v = v.replace(/\\./g, "").replace(",", "."); else if (/^\\d{1,3}(\\.\\d{3})+$/.test(v)) v = v.replace(/\\./g, ""); return Number(v); }
  var g = document.getElementById("ct-gasto"), d = document.getElementById("ct-dolar"), o = document.getElementById("ct-ano");
  function calc() { var a = num(g.value), b = num(d.value); o.textContent = a > 0 && b > 0 ? new Intl.NumberFormat("pt-BR").format(Math.round(a * 12 / b * P)) : "\\u2014"; }
  g.addEventListener("input", calc); d.addEventListener("input", calc);
})();
</script>""" % c["pontos_nacional"]

    site_oficial = (f'<a class="btn btn-ghost" href="{e(c["link"])}" target="_blank" rel="noopener nofollow">Site oficial do cartão</a>'
                    if c.get("link") else "")
    utm = "cartao_" + c["id"].replace("-", "_") + "_manager"
    corpo = f"""<section class="page-hero cartao-hero" aria-labelledby="titulo">
  <div class="wrap center">
    {trilha([("Início", "/"), ("Comparador de cartões", "/cartoes/"), (nome, caminho)])}
    <span class="kicker">{e(c["banco"])} · {e(c["programa"] or "")}</span>
    <h1 id="titulo" data-split="100">{e(nome)}: pontos, anuidade e benefícios</h1>
    <p class="lead-p gx-reveal" style="--gx-delay:400ms">{e(resumo)}</p>
    <p class="gx-reveal" style="--gx-delay:550ms;margin-top:22px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><a class="btn btn-primary" href="/cartoes/">Comparar com outros cartões</a>{site_oficial}</p>
  </div>
</section>
<section class="sec" style="padding-top:8px" aria-labelledby="dados-titulo">
  <div class="wrap" style="max-width:820px">
    <h2 id="dados-titulo" class="h2 center" style="font-size:clamp(22px,3vw,30px)">Os dados do {e(nome)}</h2>
    <div class="tabela"><table>
      <caption>{CONFERIDO} As condições mudam: confira no site do emissor antes de pedir.</caption>
      <tbody>
{tabela}
      </tbody>
    </table></div>
    <p style="margin-top:12px;font-size:13.5px;color:var(--muted)">Fontes oficiais: {fontes}</p>
    <h2 class="h2 center" style="font-size:clamp(22px,3vw,30px);margin-top:36px">Como o {e(nome)} se compara</h2>
    <p style="margin-top:14px">{e(comparacao(c, todos))}</p>
  </div>
</section>{simulador}
<section class="sec" style="padding-top:0" aria-labelledby="parecidos-titulo">
  <div class="wrap" style="max-width:1040px">
    <h2 id="parecidos-titulo" class="h2 center" style="font-size:clamp(22px,3vw,30px)">Compare com outros cartões</h2>
    <div class="channels" style="margin-top:22px;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr))">
{cards}
    </div>
    <p class="center" style="margin-top:18px"><a class="btn btn-ghost" href="/cartoes/">Ver os {len(todos)} cartões no comparador</a></p>
  </div>
</section>
<section class="sec" style="padding-top:0" aria-labelledby="duvidas-titulo">
  <div class="wrap" style="max-width:820px">
    <h2 id="duvidas-titulo" class="h2 center" style="font-size:clamp(22px,3vw,30px)">Perguntas sobre o {e(nome)}</h2>
    <div class="faq" style="margin-top:22px">
{faq_html}
    </div>
    <p class="center" style="margin-top:22px">Já tem o cartão? Na <a href="https://manager.gonorte.com.br/register" data-utm="{utm}">Central de Cartões do GO Manager</a> você vê quantos pontos cada fatura vai render. Para saber quanto valem as milhas, use a <a href="/calculadora-valor-da-milha/">calculadora de milhas</a>.</p>
  </div>
</section>
{{{{cta_b2c}}}}"""

    ld = [{"@context": "https://schema.org", "@type": "FAQPage",
           "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]},
          {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
              {"@type": "ListItem", "position": 1, "name": "Início", "item": site + "/"},
              {"@type": "ListItem", "position": 2, "name": "Comparador de cartões", "item": site + "/cartoes/"},
              {"@type": "ListItem", "position": 3, "name": nome, "item": site + caminho}]}]
    meta = {"titulo": titulo, "descricao": descricao, "caminho": caminho, "menu": "blog", "migalha": nome}
    return meta, corpo, ld


def lista_cartoes(todos: list[dict]) -> str:
    """Todos os cartões do comparador por banco, com link para a página de cada um (HTML pronto, sem depender do JavaScript)."""
    e = lambda t: html.escape(str(t), quote=True)
    bancos: dict[str, list[dict]] = {}
    for c in sorted(todos, key=lambda c: (c["banco"], nome_curto(c))):
        bancos.setdefault(c["banco"], []).append(c)
    blocos = []
    for banco, cs in bancos.items():
        itens = "".join(f'<li><a href="/cartoes/{e(c["id"])}/">{e(nome_curto(c))}</a></li>' for c in cs)
        blocos.append(f'<div class="cc-banco-lista"><h3>{e(banco)}</h3><ul>{itens}</ul></div>')
    return "\n".join(blocos)
