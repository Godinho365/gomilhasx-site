#!/usr/bin/env python3
"""Gera as páginas do site institucional a partir de _fontes/ (sem dependências; só a biblioteca padrão).

    python3 ferramentas/gerar_site.py

Fontes:
  _fontes/base.html                  esqueleto comum (cabeçalho, rodapé, scripts)
  _fontes/paginas/<nome>.html        uma página; começa com um comentário de metadados (titulo, descricao, caminho...)
  _fontes/blog/<slug>.html           um artigo; metadados + corpo do texto em HTML simples (h2, p, ul, ol, blockquote)
  _fontes/icones.svg, formulario-balcao.html, whatsapp.html, jsonld-*.json
Saída (vai para o git; publicar continua sendo só "git pull"):
  index.html, <caminho>/index.html, blog/index.html, blog/<slug>/index.html, sitemap.xml, llms.txt, llms-full.txt
"""
from __future__ import annotations

import hashlib
import html
import json
import sys
import unicodedata
import re
import subprocess
from datetime import date, datetime, timedelta, timezone
from html.parser import HTMLParser
from pathlib import Path

from enxugar import enxugar
from cenas import cena
from equipe import com_equipe
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit


def data_iso(d: str) -> str:
    """Data do artigo (AAAA-MM-DD) no formato completo com fuso de Brasília, como o Google recomenda no BlogPosting."""
    return f"{d}T09:00:00-03:00" if len(d) == 10 else d

RAIZ = Path(__file__).resolve().parents[1]
FONTES = RAIZ / "_fontes"
SITE = "https://gonorte.com.br"
MENU = [("recursos", "/recursos/", "Recursos"), ("viajantes", "/para-viajantes/", "Para viajantes"), ("agencias", "/para-agencias/", "Para agências"),
        ("planos", "/planos/", "Planos"), ("sobre", "/sobre/", "Sobre"),
        ("blog", "/blog/", "Blog"), ("contato", "/contato/", "Contato")]
# Links para os produtos levam a origem (utm_*) para o Manager, o Balcão e o GO Educação saberem de qual botão do site a pessoa veio.
PRODUTO_URL = re.compile(r"^https://(?:manager|balcao|educacao)\.(?:gomilhasx\.com|gonorte\.com\.br)(?=[/?#]|$)")
SEM_UTM = ("/privacidade", "/termos")  # páginas legais dos produtos: link informativo, sem medição
UTM_FIXO = (("utm_source", "gonorte.com.br"), ("utm_medium", "site"))
# Endereços curtos que só levam a outro site: página mínima (meta refresh + canonical), fora do sitemap.
# Para responder com 301 de verdade, o Caddy do Manager precisa de um "redir" (veja o README).
ATALHOS = {"/educacao/": ("GO Educação", "https://educacao.gonorte.com.br/", "atalho_educacao")}
# Canais de contato: o clique vira o evento "clique_contato" no Umami, com o canal
CONTATO_URL = (("https://wa.me/", "whatsapp"), ("https://api.whatsapp.com/", "whatsapp"), ("https://t.me/gonorte", "telegram"),
               ("mailto:contato@", "email"))
# Método Norte (GO Educação): o texto da oferta muda sozinho depois do fim da pré-venda. Passada a data, a CI acusa
# diferença entre o site gerado e o commitado; é só gerar de novo e enviar. Sem preço riscado e sem promessa de renda.
METODO_NORTE_PRE_VENDA_ATE = date(2026, 12, 31)
METODO_NORTE_AULAS = "15/01/2027"
BRASILIA = timezone(timedelta(hours=-3))  # sem horário de verão desde 2019
MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"]


def ler(p: Path) -> str:
    return p.read_text(encoding="utf-8")


def hoje() -> date:
    return datetime.now(BRASILIA).date()


def metodo_norte_oferta() -> str:
    """{{metodo_norte_oferta}} nas fontes: preço de pré-venda até a data limite; depois, só o início das aulas."""
    aulas = f"Aulas a partir de {METODO_NORTE_AULAS}."
    if hoje() <= METODO_NORTE_PRE_VENDA_ATE:
        return f"Pré-venda: R$ 297 até {METODO_NORTE_PRE_VENDA_ATE:%d/%m/%Y} (depois, R$ 497). {aulas}"
    return aulas


def _git(*args: str) -> str | None:
    try:
        r = subprocess.run(["git", "-C", str(RAIZ), *args], capture_output=True, text=True, check=True)
    except (OSError, subprocess.CalledProcessError):
        return None
    return r.stdout.strip()


_RASO = _git("rev-parse", "--is-shallow-repository")
if _RASO == "true":
    raise SystemExit("repositório raso (git clone --depth): as datas do sitemap vêm do histórico do git; use fetch-depth: 0")


def data_da_fonte(f: Path, padrao: str = "") -> str:
    """Data da última mudança da fonte (AAAA-MM-DD, horário de Brasília): o último commit que tocou o arquivo. Arquivo com
    mudança ainda não enviada conta como hoje (gere e faça o commit no mesmo dia). Fora de um repositório git, usa o
    campo escrito na fonte. A data vem do git, e não do relógio, para a CI gerar de novo e chegar ao mesmo resultado."""
    rel = str(f.relative_to(RAIZ))
    if _RASO is None:
        if not padrao:
            raise SystemExit(f"{rel}: fora do git e sem data na fonte (atualizado: AAAA-MM-DD)")
        return padrao
    if _git("status", "--porcelain", "--", rel):
        return hoje().isoformat()
    ts = _git("log", "-1", "--format=%ct", "--", rel)
    if not ts:
        return hoje().isoformat()
    return datetime.fromtimestamp(int(ts), BRASILIA).date().isoformat()


def sem_comentarios(saida: str) -> str:
    """Tira os comentários HTML internos da página final (anotações das fontes que não precisam ir ao visitante).
    Ficam o aviso de "página gerada" do topo e os comentários condicionais (<!--[if ...]>)."""
    def troca(m: re.Match) -> str:
        c = m.group(0)
        return c if "Página GERADA" in c or c.startswith("<!--[if") or c.startswith("<![endif]") else ""
    saida = re.sub(r"<!--.*?-->", troca, saida, flags=re.S)
    return re.sub(r"\n[ \t]*(?=\n)", "", saida)  # linha que ficou só com espaços some


def meta_e_corpo(texto: str) -> tuple[dict[str, str], str]:
    m = re.match(r"\s*<!--(.*?)-->\s*", texto, re.S)
    if not m:
        raise SystemExit("fonte sem bloco de metadados <!-- ... -->")
    meta = {}
    for linha in m.group(1).strip().splitlines():
        if ":" in linha:
            k, v = linha.split(":", 1)
            meta[k.strip()] = v.strip()
    return meta, texto[m.end():].rstrip() + "\n"


def versao(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()[:10]


def data_br(iso: str) -> str:
    d = date.fromisoformat(iso)
    return f"{d.day} de {MESES[d.month - 1]} de {d.year}"


PRODUTOS = [("icone-p.svg", "GONORTE", "A empresa, guias e calculadoras grátis", ""), ("p-manager.webp", "GO Manager", "Controle de milhas, vendas e lucro", "https://manager.gonorte.com.br/"),
            ("p-balcao.webp", "GO Balcão", "Compra e venda de milhas", "https://balcao.gonorte.com.br/"), ("p-educacao.webp", "GO Educação", "Cursos e mentorias", "https://educacao.gonorte.com.br/")]


def produtos_html() -> str:
    """Botão ao lado do logo com todos os produtos; o mesmo existe no GO Manager, no GO Balcão e na GO Educação."""
    def item(icone: str, nome: str, oque: str, url: str) -> str:
        v = hashlib.sha256((RAIZ / "assets/marca" / icone).read_bytes()).hexdigest()[:10]
        dentro = f'<img src="/assets/marca/{icone}?v={v}" alt="" width="40" height="40" loading="lazy"><div><b>{nome}</b><span>{oque}</span></div>'
        if not url:
            return f'<a href="/" aria-current="true">{dentro}<i>Você está aqui</i></a>'
        return f'<a href="{url}" data-utm="menu_produtos_{nome.split()[1].lower().replace("ã", "a").replace("ç", "c")}">{dentro}</a>'
    return ('<details class="gnp"><summary aria-label="Produtos da GONORTE" title="Produtos da GONORTE"><svg viewBox="0 0 18 18" aria-hidden="true"><rect x="0" y="0" width="4" height="4" rx="1.3"/><rect x="7" y="0" width="4" height="4" rx="1.3"/><rect x="14" y="0" width="4" height="4" rx="1.3"/><rect x="0" y="7" width="4" height="4" rx="1.3"/><rect x="7" y="7" width="4" height="4" rx="1.3"/><rect x="14" y="7" width="4" height="4" rx="1.3"/><rect x="0" y="14" width="4" height="4" rx="1.3"/><rect x="7" y="14" width="4" height="4" rx="1.3"/><rect x="14" y="14" width="4" height="4" rx="1.3"/></svg></summary>'
            '<nav class="gnp-p" aria-label="Produtos da GONORTE"><p>Produtos da GONORTE</p>' + "".join(item(*x) for x in PRODUTOS) + "</nav></details>")


def menu_html(ativo: str) -> str:
    return "".join(
        f'<a href="{href}"' + (' aria-current="page" class="on"' if chave == ativo else "") + f">{nome}</a>"
        for chave, href, nome in MENU
    )


def url_com_utm(url: str, conteudo: str) -> str:
    """Acrescenta utm_source/utm_medium/utm_content ao endereço, sem tirar nem trocar os parâmetros que já existem."""
    partes = urlsplit(url)
    q = parse_qsl(partes.query, keep_blank_values=True)
    tem = {k for k, _ in q}
    q += [(k, v) for k, v in (*UTM_FIXO, ("utm_content", conteudo)) if k not in tem]
    return urlunsplit(partes._replace(path=partes.path or "/", query=urlencode(q)))


def com_utm(saida: str, onde: str, padrao: str = "") -> str:
    """Em cada <a> para manager./balcao./educacao.gonorte.com.br, troca o atributo data-utm="identificador" pelos parâmetros utm_* no href.
    Sem data-utm: usa o padrão da página (artigos: blog_<slug>); sem padrão, para a geração, para nenhum botão ficar sem
    origem. Links internos, de terceiros, páginas legais dos produtos e links que já trazem utm_source ficam como estão."""
    def troca(m: re.Match) -> str:
        tag = m.group(0)
        mh, md = re.search(r'\shref="([^"]*)"', tag), re.search(r'\sdata-utm="([^"]*)"', tag)
        if md:
            tag = tag.replace(md.group(0), "")
            if not re.fullmatch(r"[a-z0-9_]+", md.group(1)):
                raise SystemExit(f"{onde}: data-utm inválido (use letras minúsculas, números e _): {md.group(1)!r}")
        url = html.unescape(mh.group(1)) if mh else ""
        if not PRODUTO_URL.match(url):
            if md:
                raise SystemExit(f"{onde}: data-utm em link que não é do Manager, do Balcão nem do GO Educação: {url or tag}")
            canal = next((c for prefixo, c in CONTATO_URL if url.startswith(prefixo)), "")
            if canal and "data-umami-event" not in tag:
                tag = tag.replace(mh.group(0), f'{mh.group(0)} data-umami-event="clique_contato" data-umami-event-canal="{canal}"')
            return tag
        q = dict(parse_qsl(urlsplit(url).query))
        if not md and (urlsplit(url).path.startswith(SEM_UTM) or "utm_source" in q):
            return tag
        conteudo = md.group(1) if md else padrao
        if not conteudo:
            raise SystemExit(f'{onde}: link para {url} sem data-utm="identificador_do_botao"')
        # Umami: o mesmo identificador vira o nome do botão no evento de clique (sem cookie, sem dado pessoal)
        evento = f' data-umami-event="clique_produto" data-umami-event-botao="{conteudo}"'
        return tag.replace(mh.group(0), f' href="{html.escape(url_com_utm(url, conteudo), quote=True)}"{evento}')
    return re.sub(r"<a\b[^>]*>", troca, saida)


def css_minimo(texto: str) -> str:
    """Tira comentários e espaços que não mudam nada (o CSS vai inteiro dentro de cada página)."""
    texto = re.sub(r"/\*.*?\*/", "", texto, flags=re.S)
    texto = re.sub(r"\s+", " ", texto)
    return re.sub(r"\s*([{};,])\s*", r"\1", texto).replace(";}", "}").strip()


# Imagens com versões menores (ferramentas/otimizar_imagens.py): srcset montado aqui; "sizes" vem da fonte ou do padrão.
IMAGENS: dict[str, dict] = json.loads(ler(RAIZ / "assets/imagens.json"))
SIZES_PADRAO = {"/assets/fotos/": "100vw", "/assets/telas/": "(max-width: 767px) 280px, 360px"}


_VERSOES: dict[str, str] = {}


def com_versao(url: str) -> str:
    """/assets/... ganha ?v=<hash do arquivo>: o endereço muda quando o arquivo muda, então o Caddy pode guardar por 1 ano."""
    if not url.startswith("/assets/") or "?" in url:
        return url
    if url not in _VERSOES:
        _VERSOES[url] = versao(RAIZ / url.lstrip("/"))
    return f"{url}?v={_VERSOES[url]}"


def imagens_responsivas(saida: str) -> str:
    """Em cada <img> de /assets/: endereço com versão e, nas fotos e telas com versões menores, srcset + sizes."""
    def troca(m: re.Match) -> str:
        tag = m.group(0)
        ms = re.search(r'\ssrc="([^"]+)"', tag)
        if not ms:
            return tag
        src = ms.group(1)
        info = IMAGENS.get(src.split("?")[0])
        novo = f' src="{com_versao(src)}"'
        if info and " width=" not in tag:
            novo += dimensoes(src)
        if info and info["versoes"] and " srcset=" not in tag:
            srcset = ", ".join(f"{com_versao(u)} {w}w" for u, w in info["versoes"]) + f", {com_versao(src)} {info['w']}w"
            novo += f' srcset="{srcset}"'
            if " sizes=" not in tag:
                padrao = next(v for k, v in SIZES_PADRAO.items() if src.startswith(k))
                tag = tag.replace("<img ", f'<img sizes="{padrao}" ', 1)
        return tag.replace(ms.group(0), novo, 1)
    return re.sub(r"<img\b[^>]*>", troca, saida)


def dimensoes(src: str) -> str:
    """width/height do original: o navegador reserva o espaço antes da imagem chegar (sem deslocar o layout)."""
    info = IMAGENS.get(src.split("?")[0])
    return f' width="{info["w"]}" height="{info["h"]}"' if info else ""


def preload_imagens(lista: str, conteudo: str) -> str:
    """<link rel=preload> da imagem do LCP com o mesmo srcset/sizes do <img> (senão o navegador baixa duas versões)."""
    links = []
    for src in filter(None, (x.strip() for x in lista.split(","))):
        m = re.search(r'<img\b[^>]*\ssrc="(' + re.escape(src) + r'(?:\?v=\w+)?)"[^>]*>', conteudo)
        extra = ""
        if m:
            src = m.group(1)
            for attr, nome in (("srcset", "imagesrcset"), ("sizes", "imagesizes")):
                a = re.search(rf'\s{attr}="([^"]*)"', m.group(0))
                if a:
                    extra += f' {nome}="{a.group(1)}"'
        links.append(f'<link rel="preload" as="image" href="{src}"{extra} fetchpriority="high">\n')
    return "".join(links)


def jsonld(itens: list[dict | str]) -> str:
    out = []
    for it in itens:
        corpo = it if isinstance(it, str) else json.dumps(it, ensure_ascii=False, separators=(",", ":"))
        out.append(f'<script type="application/ld+json">\n{corpo.strip()}\n</script>\n')
    return "".join(out)


BASE = ler(FONTES / "base.html")
COMUM = {
    "icones": ler(FONTES / "icones.svg").strip(),
    "formulario": ler(FONTES / "formulario-balcao.html").strip(),
    "whatsapp": ler(FONTES / "whatsapp.html").strip(),
    "css": re.sub(r'url\("(/assets/[^"?]+)"\)', lambda m: f'url("{com_versao(m.group(1))}")',
                  css_minimo(ler(RAIZ / "assets/site.css") + ler(RAIZ / "assets/motion/gomilhasx-motion.css"))),
    "fonte_titulo": com_versao("/assets/stack-sans-headline-latin.woff2"),
    "icone": com_versao("/assets/marca/icone-p.svg"),  # 7 KB; o icone.svg original (21 KB) fica para peças e impressos
    # fonte do nome no logo (3 KB): pré-carregada para não esperar o CSS pedir (cadeia de rede do PageSpeed)
    "fonte_marca": com_versao("/assets/inter-marca.woff2"),
    "motion_js": com_versao("/assets/motion/gomilhasx-motion.js"),
    "v_js": versao(RAIZ / "assets/site-motion.js"),
    "v_lead_css": versao(RAIZ / "assets/lead.css"),
    "v_lead_js": versao(RAIZ / "assets/lead.js"),
    "v_consentimento_js": versao(RAIZ / "assets/consentimento.js"),
    "v_go_tracker_js": versao(RAIZ / "assets/go-tracker.js"),
}
# Chamada final por jornada: {{cta}} = duas portas (páginas neutras, blog); {{cta_b2b}} = quem trabalha com milhas;
# {{cta_b2c}} = quem viaja com milhas; {{cta_iniciante}} = quem está começando (renda extra ou viajar pagando menos)
CTA = ler(FONTES / "cta-final.html").strip()
# Aeroportos do campo "Cidade de saída / Destino" (cópia de src/domain/airports.ts do GO Manager: a mesma lista do
# formulário de cotação do site de agência)
AEROPORTOS_JSON = json.dumps(json.loads(ler(FONTES / "dados" / "aeroportos.json")), ensure_ascii=False, separators=(",", ":"))
CTAS = {"{{aeroportos_json}}": AEROPORTOS_JSON, "{{depoimentos_balcao}}": ler(FONTES / "depoimentos-balcao.html").strip(), "{{depoimentos_manager}}": ler(FONTES / "depoimentos-manager.html").strip(), "{{cta_b2b}}": ler(FONTES / "cta-final-b2b.html").strip(), "{{cta_b2c}}": ler(FONTES / "cta-final-b2c.html").strip(),
        "{{cta_iniciante}}": ler(FONTES / "cta-final-iniciante.html").strip(), "{{cta}}": CTA,
        "{{mapa}}": ler(FONTES / "mapa-aeroporto.html").strip(),
        "{{automacoes}}": re.sub(r"<!--.*?-->\n?", "", ler(FONTES / "automacoes.html"), flags=re.S).strip("\n")}
JSONLD_ARQ = {f.stem.removeprefix("jsonld-"): ler(f) for f in sorted(FONTES.glob("jsonld-*.json"))}


def trilha(itens: list[tuple[str, str]]) -> str:
    """Trilha de navegação visível, com os mesmos itens do BreadcrumbList: [(nome, caminho), ...]; o último é a página atual."""
    partes = [f'<a href="{c}">{html.escape(n)}</a>' for n, c in itens[:-1]] + [f'<span aria-current="page">{html.escape(itens[-1][0])}</span>']
    return '<nav class="trilha" aria-label="Trilha de navegação">' + '<span class="sep" aria-hidden="true">›</span>'.join(partes) + "</nav>"


def faq_da_pagina(conteudo: str) -> dict:
    """FAQPage montado com as perguntas que aparecem na própria página (<details><summary>pergunta</summary><p>resposta</p>)."""
    itens = []
    for q, a in re.findall(r"<summary>(.*?)</summary>\s*<p>(.*?)</p>", conteudo, re.S):
        texto = lambda h: html.unescape(re.sub(r"<[^>]+>", "", h)).strip()
        itens.append({"@type": "Question", "name": texto(q), "acceptedAnswer": {"@type": "Answer", "text": texto(a)}})
    return {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": itens}


def pricing_md(conteudo: str) -> str:
    """pricing.md: os planos e preços de /planos/ em Markdown simples, para assistentes de IA e agentes lerem sem
    interpretar a página. Lido da própria página de planos (mesma fonte do JSON-LD Offer), então nunca diverge dela."""
    def txt(h: str) -> str:
        return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", h))).strip()
    def attr(tag: str, nome: str) -> str:
        m = re.search(nome + r'="([^"]*)"', tag)
        return html.unescape(m.group(1)) if m else ""
    produtos = {"manager": ("GO Manager", "https://manager.gonorte.com.br/"), "balcao": ("GO Balcão", "https://balcao.gonorte.com.br/")}
    saida = ["# Planos e preços da GONORTE", "",
             f"Gerado a partir de {SITE}/planos/. Valores em reais (BRL). Cada produto tem a própria assinatura.", ""]
    nota = re.search(r'class="pill2">(.*?)</', conteudo, re.S)
    if nota:
        saida += [txt(nota.group(1)) + ".", ""]
    for chave, bloco in re.findall(r'<div class="pgroup" data-grupo="(\w+)"[^>]*>(.*?)(?=<div class="pgroup"|<div class="proof)', conteudo, re.S):
        nome, url = produtos[chave]
        saida += [f"## {nome}", "", f"Site: {url}", ""]
        for cartao in re.split(r'<div class="pcard\b', bloco)[1:]:
            plano = txt(re.search(r"<h3>(.*?)</h3>", cartao, re.S).group(1))
            para = re.search(r'<p class="tag2">(.*?)</p>', cartao, re.S)
            forte = re.search(r"<strong [^>]*>", cartao).group(0)
            sufixo = re.search(r'<p class="amt">.*?<span ([^>]*)>', cartao, re.S).group(1)
            sub = re.search(r'<p class="sub2" ([^>]*)>', cartao).group(1)
            mensal, anual = attr(forte, "data-mensal"), attr(forte, "data-anual")
            saida += [f"### {plano}", ""] + ([txt(para.group(1)) + ".", ""] if para else [])
            if mensal == anual:
                saida.append(f"- Preço: {mensal} ({attr(sub, 'data-mensal')})")
            else:
                saida.append(f"- Mensal: {mensal}{attr(sufixo, 'data-mensal')} ({attr(sub, 'data-mensal')})")
                saida.append(f"- Anual: {anual}{attr(sufixo, 'data-anual')} ({attr(sub, 'data-anual')})")
            vit = re.search(r'<p class="vit">(.*?)</p>', cartao, re.S)
            if vit:
                saida.append(f"- {txt(vit.group(1))}")
            itens = [txt(li) for li in re.findall(r"<li>(.*?)</li>", cartao, re.S)]
            if itens:
                saida.append("- Inclui: " + "; ".join(itens))
            saida.append("")
    perguntas = re.findall(r"<summary>(.*?)</summary>\s*<p>(.*?)</p>", conteudo, re.S)
    if perguntas:
        saida += ["## Perguntas sobre os planos", ""]
        for q, a in perguntas:
            saida += [f"**{txt(q)}**", txt(a), ""]
    saida += [f"Mais detalhes: {SITE}/planos/ e {SITE}/duvidas/. Contato: contato@gonorte.com.br."]
    return "\n".join(saida).rstrip() + "\n"


def preco_numero(texto: str) -> str:
    """"R$ 1.200,64" -> "1200.64"; "Grátis" -> "0"."""
    m = re.search(r"\d[\d.]*(?:,\d+)?", texto)
    return m.group(0).replace(".", "").replace(",", ".") if m else "0"


def ofertas_da_pagina(conteudo: str) -> dict:
    """Offer de cada plano com os preços que estão na própria página de planos (grupos data-grupo="manager|balcao", um
    <h3> por plano e <strong data-mensal="R$ ..." data-anual="R$ ...">): o dado estruturado nunca diverge do que se lê."""
    apps = []
    for chave, bloco in re.findall(r'<div class="pgroup" data-grupo="(\w+)"[^>]*>(.*?)(?=<div class="pgroup"|<div class="proof)', conteudo, re.S):
        ofertas = []
        for nome, mensal, anual in re.findall(r'<h3>(.*?)</h3>.*?<strong data-mensal="([^"]*)" data-anual="([^"]*)"', bloco, re.S):
            nome = html.unescape(re.sub(r"<[^>]+>", "", nome)).strip()
            for periodo, preco in (("mensal", mensal), ("anual", anual)):
                if preco_numero(preco) == "0" and periodo == "anual":
                    continue  # plano grátis: uma oferta só
                ofertas.append({"@type": "Offer", "name": nome if preco_numero(preco) == "0" else f"{nome}, {periodo}",
                                "price": preco_numero(preco), "priceCurrency": "BRL", "url": SITE + "/planos/"})
        if not ofertas:
            raise SystemExit(f"/planos/: nenhum preço encontrado no grupo {chave} (jsonld ofertas-pagina)")
        apps.append({"@type": "SoftwareApplication", "@id": f"{SITE}/#{chave}", "name": {"manager": "GO Manager", "balcao": "GO Balcão"}[chave],
                     "url": f"https://{chave}.gonorte.com.br/", "applicationCategory": "BusinessApplication",
                     "operatingSystem": "Web" if chave == "manager" else "Web, Telegram", "offers": ofertas})
    if not apps:
        raise SystemExit("jsonld ofertas-pagina: a página não tem grupos de planos")
    return {"@context": "https://schema.org", "@graph": apps}


def aplicativo_da_pagina(meta: dict[str, str]) -> dict:
    """WebApplication das calculadoras e do simulador: ferramenta grátis que roda no navegador."""
    return {"@context": "https://schema.org", "@type": "WebApplication", "name": meta.get("migalha", meta["titulo"].split(" | ")[0]),
            "url": SITE + meta["caminho"], "description": meta["descricao"], "applicationCategory": "FinanceApplication",
            "operatingSystem": "Web", "browserRequirements": "Requer JavaScript", "inLanguage": "pt-BR", "isAccessibleForFree": True,
            "offers": {"@type": "Offer", "price": "0", "priceCurrency": "BRL"}, "publisher": {"@id": SITE + "/#organization"}}


def com_cena(conteudo: str, nome: str) -> str:
    """Põe a cena da página (ferramentas/cenas.py) no fim do topo."""
    m = re.search(r'<section class="page-hero"([^>]*)>(.*?)</section>', conteudo, re.S) if nome else None
    if not m:
        return conteudo
    attrs = re.sub(r' data-tema| style="[^"]*"', "", m.group(1))
    return conteudo[:m.start()] + f'<section class="page-hero" data-tema data-cena="{nome}"{attrs}>{m.group(2)}{cena(nome)}</section>' + conteudo[m.end():]


def montar(meta: dict[str, str], conteudo: str, extra_jsonld: list[dict] | None = None, utm_padrao: str = "") -> str:
    conteudo = com_cena(conteudo, meta.get("cena", ""))
    conteudo = com_equipe(conteudo, meta["caminho"])
    ld: list[dict | str] = []
    for n in filter(None, (x.strip() for x in meta.get("jsonld", "").split(","))):
        if n == "faq-pagina":
            ld.append(faq_da_pagina(conteudo))
        elif n == "ofertas-pagina":
            ld.append(ofertas_da_pagina(conteudo))
        elif n == "aplicativo":
            ld.append(aplicativo_da_pagina(meta))
        elif n == "produtos":
            # os SoftwareApplication do jsonld-organizacao.json (GO Manager e GO Balcão), para a página de recursos
            grafo = json.loads(JSONLD_ARQ["organizacao"])["@graph"]
            ld.append({"@context": "https://schema.org", "@graph": [x for x in grafo if x.get("@type") == "SoftwareApplication"]})
        elif n in JSONLD_ARQ:
            ld.append(JSONLD_ARQ[n])
        else:
            raise SystemExit(f"jsonld desconhecido em {meta['caminho']}: {n}")
    ld += extra_jsonld or []
    caminho = meta["caminho"]
    indexavel = "noindex" not in meta.get("robots", "")
    if indexavel and caminho != "/" and not any(isinstance(x, dict) and x.get("@type") == "BreadcrumbList" for x in ld):
        ld.append({"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Início", "item": SITE + "/"},
            {"@type": "ListItem", "position": 2, "name": meta.get("migalha", meta["titulo"].split(" | ")[0]), "item": SITE + caminho}]})
    # trilha visível no topo das páginas com page-hero (os artigos montam a deles)
    if indexavel and caminho != "/" and '<section class="page-hero"' in conteudo:
        nome = meta.get("migalha", meta["titulo"].split(" | ")[0])
        conteudo = re.sub(r'(<section class="page-hero"[^>]*>\s*<div class="wrap center">)', lambda m: m.group(1) + trilha([("Início", "/"), (nome, caminho)]), conteudo, count=1)
    conteudo = imagens_responsivas(conteudo)
    # scripts da própria página: endereço com versão (cache de 1 ano e, quando mudam, quem já visitou recebe o novo na hora)
    conteudo = re.sub(r'((?:<script src=|import\()")(/assets/[\w-]+\.js)(?=")', lambda m: m.group(1) + com_versao(m.group(2)), conteudo)
    imagem = meta.get("imagem", "/og-image.png?v=6")
    valores = {
        **COMUM,
        "titulo": html.escape(meta["titulo"], quote=True),
        "descricao": html.escape(meta["descricao"], quote=True),
        "caminho": caminho,
        "robots": meta.get("robots", "index, follow, max-image-preview:large"),
        # página de erro (404.html) é servida em qualquer endereço: sem canonical
        "canonical": f'<link rel="canonical" href="{SITE}{caminho}">\n' if indexavel else "",
        "og_tipo": meta.get("og_tipo", "website"),
        "imagem": imagem if imagem.startswith("http") else SITE + imagem,
        "preload": preload_imagens(meta.get("preload", ""), conteudo),
        "jsonld": jsonld(ld),
        "classe": meta.get("classe", "pagina"),
        "menu": menu_html(meta.get("menu", "")),
        "produtos": produtos_html(),
        "conteudo": conteudo.rstrip(),
    }
    saida = BASE
    for k, v in valores.items():
        saida = saida.replace("{{" + k + "}}", v)
    if "{{promocoes_json}}" in saida:  # /blog/promocoes/: as promoções do Compliance do GO Manager (fatos + fonte), de _fontes/dados/promocoes.json
        saida = saida.replace("{{promocoes_json}}", json.dumps(json.loads(ler(FONTES / "dados" / "promocoes.json")), ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/"))
    if "{{cartoes_json}}" in saida:  # /cartoes/: os dados do comparador, de _fontes/dados/cartoes.json (fontes oficiais)
        saida = saida.replace("{{cartoes_json}}", json.dumps(json.loads(ler(FONTES / "dados" / "cartoes.json")), ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/"))
    if "{{cartoes_lista}}" in saida:  # /cartoes/: os cartões por banco, com link, no HTML (o comparador em si é JavaScript)
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        from cartoes_paginas import lista_cartoes
        saida = saida.replace("{{cartoes_lista}}", lista_cartoes(json.loads(ler(FONTES / "dados" / "cartoes.json"))))
    saida = sem_comentarios(saida.replace("{{metodo_norte_oferta}}", metodo_norte_oferta()))
    resto = re.findall(r"\{\{\w+\}\}", saida)
    if resto:
        raise SystemExit(f"marcadores sem valor em {caminho}: {resto}")
    return com_utm(saida, caminho, utm_padrao)


def gravar(caminho: str, conteudo: str, gerados: list[str]) -> None:
    # "/404.html" (endereço terminado em .html) vira o próprio arquivo; os demais, <caminho>/index.html
    destino = RAIZ / ("index.html" if caminho == "/" else caminho.strip("/") if caminho.endswith(".html") else caminho.strip("/") + "/index.html")
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_text(enxugar(conteudo), encoding="utf-8")
    gerados.append(str(destino.relative_to(RAIZ)))


# "Leia também" no fim de cada artigo: metadado "leia:" com páginas do site (por público, ferramentas) e/ou produtos
LEIA = {
    "/para-viajantes/": ("Para viajantes", "Ache passagens mais baratas: compare milhas com dinheiro e organize os seus pontos."),
    "/para-milheiros/": ("Para milheiros", "Custo do milheiro, lucro por venda e o Módulo Milheiro do GO Balcão."),
    "/comecar-com-milhas/": ("Começar com milhas", "Como funciona, o que os programas proíbem, os riscos e os primeiros passos."),
    "/para-agencias/": ("Para agências", "Contas de clientes, equipe e emissões com fornecedores, num lugar só."),
    "/calculadora-custo-do-milheiro/": ("Calculadora do custo do milheiro", "Grátis e sem cadastro: o custo de uma compra ou transferência."),
    "/planilha-de-milhas/": ("Planilha de milhas grátis", "Saldos, custo médio e vendas por programa, para baixar."),
    "/seguranca/": ("Segurança no GO Balcão", "Verificação de identidade, intermediação e reputação pública."),
    "/gestao-de-milhas/": ("Gestão de milhas", "O guia completo: custo, vencimentos, lucro e ferramentas grátis."),
    "/controle-de-milhas/": ("Controle de milhas", "Saldo, validade e custo de cada conta, por titular e programa."),
    "/cartoes/": ("Comparador de cartões para milhas", "Pontos por dólar, anuidade e salas VIP, com dados dos sites oficiais."),
    "/calculadora-valor-da-milha/": ("Calculadora de milhas em reais", "Converta milhas em reais e veja quanto o milheiro rende na passagem."),
    "/calculadora-preco-passagem-milhas/": ("Calculadora de preço de passagem com milhas", "Custo da emissão, preço com a sua margem e lucro, sem cadastro."),
    "/simulador-transferencia-bonificada/": ("Simulador de transferência bonificada", "Milhas que chegam, novo custo do milheiro e lucro se vender."),
    "/conversor-de-moedas/": ("Conversor de moedas com IOF", "Dólar e euro para real com IOF, para a fatura e as taxas da emissão."),
    "/carteira-de-milhas/": ("Carteira de milhas", "Seus pontos como uma carteira de ações: custo, valor de hoje e peso de cada programa."),
    "/vender-milhas/": ("Vender milhas", "Regras dos programas, riscos e como vender com segurança."),
    "/comprar-milhas/": ("Comprar milhas", "Como a compra funciona e o que conferir antes de pagar."),
    "/golpes-de-milhas/": ("Golpes com milhas", "Os golpes mais comuns e como se proteger."),
    "/viagens-em-grupo/": ("Viagens em grupo", "Igreja, escola, empresa ou grupo: peça a cotação das passagens."),
    "manager": ("https://manager.gonorte.com.br/register", "GO Manager, 7 dias de teste sem cartão", "O custo do milheiro recalculado a cada compra, transferência e venda."),
    "balcao": ("https://balcao.gonorte.com.br/", "GO Balcão", "Compre e venda milhas com quem tem identidade conferida e PIX intermediado."),
    "educacao": ("https://educacao.gonorte.com.br/cursos/metodo-norte/", "Método Norte, da GO Educação", "Formação em emissão com milhas, custo, preço e compra e venda com segurança."),
}


def atualizado_em(p: dict) -> str:
    """ · Atualizado em <data>, quando o artigo mudou depois da publicação (a mesma data do dateModified)."""
    if p["modificado"] <= p["data"]:
        return ""
    return f' · Atualizado em <time datetime="{p["modificado"]}">{data_br(p["modificado"])}</time>'


def cta_do_post(p: dict) -> str:
    """Chamada final do artigo: metadado "cta:" (b2b, b2c ou iniciante) escolhe a jornada; sem ele, as duas portas."""
    qual = p.get("cta", "").strip()
    if not qual:
        return CTA
    if "{{cta_" + qual + "}}" not in CTAS:
        raise SystemExit(f"blog/{p['slug']}: cta desconhecido: {qual} (use b2b, b2c ou iniciante)")
    return CTAS["{{cta_" + qual + "}}"]


def leia_tambem(slug: str, itens: str) -> str:
    lis = []
    for chave in filter(None, (x.strip() for x in itens.split(","))):
        if chave not in LEIA:
            raise SystemExit(f"blog/{slug}: leia desconhecido: {chave}")
        if chave.startswith("/"):
            nome, txt = LEIA[chave]
            lis.append(f'<li><a href="{chave}"><b>{html.escape(nome)}</b><span>{html.escape(txt)}</span></a></li>')
        else:
            url, nome, txt = LEIA[chave]
            lis.append(f'<li class="produto"><a href="{url}" data-utm="blog_{slug.replace("-", "_")}_leia_{chave}"><b>{html.escape(nome)}</b><span>{html.escape(txt)}</span></a></li>')
    if not lis:
        return ""
    return f'\n  <aside class="leia-tambem" aria-labelledby="leia-titulo"><p class="t" id="leia-titulo">Leia também</p><ul>{"".join(lis)}</ul></aside>'


def palavras_busca(p: dict) -> str:
    """Busca do blog: as palavras do artigo (sem acento, sem repetir, 3+ letras), para achar o que não está no título."""
    texto = html.unescape(re.sub(r"<[^>]+>", " ", p.get("descricao", "") + " " + p.get("corpo", ""))).lower()
    texto = unicodedata.normalize("NFD", texto)
    texto = "".join(ch for ch in texto if unicodedata.category(ch) != "Mn")
    vistas = dict.fromkeys(w for w in re.findall(r"[a-z0-9]{3,}", texto))
    return " ".join(vistas)


def cartao_post(p: dict, destaque: bool = False) -> str:
    classe = "post-card destaque" if destaque else "post-card"
    sizes = "(max-width: 767px) 100vw, " + ("610px" if destaque else "360px")
    return (f'<a class="{classe} gx-card gx-reveal" href="/blog/{p["slug"]}/">'
            f'<span class="pc-img"><img sizes="{sizes}" src="{p["imagem"]}" alt=""{dimensoes(p["imagem"])} loading="lazy" decoding="async"></span>'
            f'<span class="pc-body"><span class="pc-meta"><b>{html.escape(p["categoria"])}</b> · <time datetime="{p["data"]}">{data_br(p["data"])}</time> · {p["leitura"]} min de leitura</span>'
            f'<span class="pc-t">{html.escape(p["titulo_curto"])}</span><span class="pc-r">{html.escape(p["resumo"])}</span></span></a>')


# llms.txt: as páginas do sitemap, agrupadas (toda página indexável precisa estar num grupo; artigos vão para o blog)
LLMS_GRUPOS = [
    ("Páginas dos produtos", ["/recursos/", "/planos/", "/go-whats/", "/seguranca/", "/claude/"]),
    ("Por público", ["/para-viajantes/", "/para-milheiros/", "/para-agencias/", "/viagens-em-grupo/", "/comecar-com-milhas/"]),
    ("Ferramentas grátis (sem cadastro)", ["/calculadora-custo-do-milheiro/", "/calculadora-valor-da-milha/", "/cartoes/", "/calculadora-preco-passagem-milhas/",
                                           "/simulador-transferencia-bonificada/", "/planilha-de-milhas/", "/conversor-de-moedas/", "/carteira-de-milhas/", "/teste-de-milhas/"]),
    ("Guias", ["/gestao-de-milhas/", "/controle-de-milhas/", "/comprar-milhas/", "/vender-milhas/", "/golpes-de-milhas/"]),
    ("Blog", ["/blog/"]),  # + cada artigo, do mais novo ao mais antigo
    ("Institucional", ["/", "/sobre/", "/duvidas/", "/contato/"]),
]


class _Texto(HTMLParser):
    """HTML do conteúdo -> texto simples (títulos com #, itens com -), sem scripts, estilos, ícones, formulários e
    sem o que é só ilustração (aria-hidden), como os mocks de telas com nomes de exemplo."""
    PULAR = {"script", "style", "svg", "form", "template", "noscript", "button"}
    BLOCO = {"p", "div", "section", "article", "aside", "header", "footer", "li", "tr", "details", "summary", "figure",
             "figcaption", "blockquote", "ul", "ol", "table", "h1", "h2", "h3", "h4", "br", "dt", "dd"}
    VAZIAS = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.partes: list[str] = []
        self.pulando = 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if self.pulando:
            if tag not in self.VAZIAS:
                self.pulando += 1
            return
        if tag in self.PULAR or a.get("aria-hidden") == "true" or "hidden" in a:
            if tag not in self.VAZIAS:
                self.pulando = 1
            return
        if tag in self.BLOCO:
            self.partes.append("\n")
        if tag in ("h1", "h2", "h3", "h4"):
            self.partes.append("#" * (int(tag[1]) + 1) + " ")
        elif tag == "li":
            self.partes.append("- ")
        elif tag == "img" and a.get("alt"):
            self.partes.append(f"[{a['alt']}]")

    def handle_endtag(self, tag):
        if self.pulando:
            if tag not in self.VAZIAS:
                self.pulando -= 1
            return
        if tag in self.BLOCO:
            self.partes.append("\n")
        elif tag in ("td", "th"):
            self.partes.append(" | ")
        elif tag in ("a", "span", "small", "b", "strong"):
            self.partes.append(" ")  # botões e rótulos lado a lado não grudam ("15 diasde teste")

    def handle_data(self, data):
        if not self.pulando:
            self.partes.append(data)

    def texto(self) -> str:
        linhas = (re.sub(r" ([,.;:!?)])", r"\1", re.sub(r"[ \t\r\f\v]+", " ", l)).strip() for l in "".join(self.partes).split("\n"))
        return "\n\n".join(l for l in linhas if l and l not in ("-", "#", "##", "###", "####", "#####"))


def texto_limpo(conteudo: str) -> str:
    conteudo = re.sub(r"<!--.*?-->", "", conteudo, flags=re.S)
    conteudo = re.sub(r"\{\{\w+\}\}", "", conteudo.replace("{{metodo_norte_oferta}}", metodo_norte_oferta()))
    t = _Texto()
    t.feed(conteudo)
    t.close()
    return t.texto()


def gravar_llms(urls: list[tuple[str, str]], paginas: dict[str, tuple[str, str, str]], gerados: list[str]) -> None:
    """llms.txt (índice para assistentes de IA: o cabeçalho de _fontes/llms.txt + as páginas do sitemap, agrupadas, com título e
    descrição) e llms-full.txt (o texto de cada página e artigo, sem HTML)."""
    no_sitemap = [u for u, _ in urls]
    artigos = [u for u in no_sitemap if u.startswith("/blog/") and u != "/blog/"]
    cartoes_pg = [u for u in no_sitemap if u.startswith("/cartoes/") and u != "/cartoes/"]
    agrupadas = [u for _, lista in LLMS_GRUPOS for u in lista]
    faltam = set(no_sitemap) - set(agrupadas) - set(artigos) - set(cartoes_pg)
    sobram = set(agrupadas) - set(no_sitemap)
    if faltam or sobram:
        raise SystemExit(f"LLMS_GRUPOS em gerar_site.py: sem grupo {sorted(faltam)}; fora do sitemap {sorted(sobram)}")
    nome = lambda u: paginas[u][0].removesuffix(" | GONORTE")
    secoes, completo = [], []
    for titulo, lista in LLMS_GRUPOS:
        if titulo == "Blog":
            lista = lista + artigos
        if "/cartoes/" in lista:
            lista = lista + cartoes_pg
        secoes.append(f"## {titulo}\n\n" + "\n".join(f"- [{nome(u)}]({SITE}{u}): {paginas[u][1]}" for u in lista))
        for u in lista:
            corpo = texto_limpo(paginas[u][2])
            completo.append(f"# {nome(u)}\n\nEndereço: {SITE}{u}\n\n{paginas[u][1]}" + (f"\n\n{corpo}" if corpo else ""))
    modelo = ler(FONTES / "llms.txt").replace("{{metodo_norte_oferta}}", metodo_norte_oferta())
    if "{{paginas}}" not in modelo:
        raise SystemExit("_fontes/llms.txt: falta o marcador {{paginas}}")
    indice = modelo.replace("{{paginas}}", "\n\n".join(secoes)).rstrip() + "\n"
    (RAIZ / "llms.txt").write_text(indice, encoding="utf-8")
    cabeca = modelo.split("{{paginas}}")[0].split("\n## ")[0].rstrip()  # título e resumo da empresa
    (RAIZ / "llms-full.txt").write_text(
        f"{cabeca}\n\nTexto completo das páginas e artigos de {SITE}/ (índice em {SITE}/llms.txt).\n\n"
        + "\n\n---\n\n".join(completo) + "\n", encoding="utf-8")
    gerados += ["llms.txt", "llms-full.txt"]


def principal() -> None:
    gerados: list[str] = []
    urls: list[tuple[str, str]] = []
    paginas_llms: dict[str, tuple[str, str, str]] = {}  # caminho -> (título, descrição, HTML do conteúdo)

    # Artigos do blog
    posts = []
    for f in sorted((FONTES / "blog").glob("*.html")):
        meta, corpo = meta_e_corpo(ler(f))
        meta["slug"] = f.stem
        meta["corpo"] = corpo
        if not meta.get("imagem_alt"):
            raise SystemExit(f"blog/{f.stem}: falta imagem_alt (descrição curta da foto de capa)")
        meta.setdefault("leitura", str(max(2, round(len(re.sub(r"<[^>]+>", " ", corpo).split()) / 200))))
        # dateModified e lastmod: a mudança mais recente da fonte (git), nunca antes da data de publicação
        meta["modificado"] = max(meta["data"], data_da_fonte(f, meta.get("atualizado", meta["data"])))
        posts.append(meta)
    posts.sort(key=lambda p: p["data"], reverse=True)

    # Páginas
    for f in sorted((FONTES / "paginas").glob("*.html")):
        meta, corpo = meta_e_corpo(ler(f))
        if f.stem == "planos":
            (RAIZ / "pricing.md").write_text(pricing_md(corpo.replace("{{metodo_norte_oferta}}", metodo_norte_oferta())), encoding="utf-8")
            gerados.append("pricing.md")
        if not meta.get("imagem") and (RAIZ / "assets" / "og" / f"{f.stem}.jpg").exists():
            meta["imagem"] = com_versao(f"/assets/og/{f.stem}.jpg")
        for marca, bloco in CTAS.items():
            corpo = corpo.replace(marca, bloco)
        if "{{blog_recentes}}" in corpo:
            corpo = corpo.replace("{{blog_recentes}}", "\n".join(cartao_post(p) for p in posts[:3]))
        gravar(meta["caminho"], montar(meta, corpo), gerados)
        if "noindex" not in meta.get("robots", ""):
            if meta.get("atualizado") and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", meta["atualizado"]):
                raise SystemExit(f"paginas/{f.name}: atualizado: precisa ser AAAA-MM-DD")
            urls.append((meta["caminho"], data_da_fonte(f, meta.get("atualizado", ""))))
            paginas_llms[meta["caminho"]] = (meta["titulo"], meta["descricao"], meta_e_corpo(ler(f))[1])  # sem a chamada final

    # Uma página por cartão do comparador (ferramentas/cartoes_paginas.py)
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from cartoes_paginas import pagina_cartao
    cartoes_dados = json.loads(ler(FONTES / "dados" / "cartoes.json"))
    for cartao in cartoes_dados:
        meta, corpo, ld = pagina_cartao(cartao, cartoes_dados, SITE, trilha)
        corpo = corpo.replace("{{cta_b2c}}", CTAS["{{cta_b2c}}"])
        gravar(meta["caminho"], montar(meta, corpo, ld), gerados)
        urls.append((meta["caminho"], data_da_fonte(FONTES / "dados" / "cartoes.json", "")))
        paginas_llms[meta["caminho"]] = (meta["titulo"], meta["descricao"], corpo)

    # Lista do blog
    if posts:
        cats = sorted({p["categoria"] for p in posts})
        filtros = '<button type="button" aria-pressed="true" data-cat="">Todos</button>' + "".join(
            f'<button type="button" aria-pressed="false" data-cat="{html.escape(c)}">{html.escape(c)}</button>' for c in cats)
        cartoes = cartao_post(posts[0], destaque=True) + "\n" + "\n".join(
            cartao_post(p).replace('class="post-card', f'data-cat="{html.escape(p["categoria"])}" data-busca="{palavras_busca(p)}" class="post-card') for p in posts[1:])
        cartoes = cartoes.replace('<a class="post-card destaque', f'<a data-cat="{html.escape(posts[0]["categoria"])}" data-busca="{palavras_busca(posts[0])}" class="post-card destaque', 1)
        corpo = f'''<section class="page-hero" data-tema aria-labelledby="titulo">
  <div class="wrap center"><span class="kicker">Revista de bordo</span><h1 id="titulo" data-split="100">Blog de milhas: o que você precisa saber antes do embarque</h1>
  <p class="lead-p gx-reveal">Custo do milheiro, transferência, compra, venda e golpe. Leia antes de gastar ponto à toa.</p>
  <nav class="blog-abas" aria-label="Seções do blog"><a href="/blog/" aria-current="page">Artigos</a><a href="/blog/promocoes/">Calendário de promoções</a><a href="/cartoes/">Comparador de cartões</a></nav></div>
</section>
<script src="/assets/rotas.js" defer></script>
<section class="sec" style="padding-top:24px" aria-label="Artigos">
  <div class="wrap">
    <div class="blog-busca"><label for="blog-q" class="sr-only">Buscar no blog</label><input id="blog-q" type="search" placeholder="Buscar no blog: milheiro, Smiles, transferência..." autocomplete="off"></div>
    <div class="chips-row blog-filtros" role="group" aria-label="Filtrar por assunto">{filtros}</div>
    <p class="blog-conta" id="blog-conta" aria-live="polite"></p>
    <div class="post-grid" id="blog-grid">
{cartoes}
    </div>
    <p class="blog-vazio" id="blog-vazio" hidden>Nenhum artigo encontrado. Tente outra palavra ou outro assunto.</p>
    <nav class="blog-pag" id="blog-pag" aria-label="Páginas do blog"></nav>
  </div>
</section>
{CTAS["{{mapa}}"]}
{CTA}
<script>
// Blog: busca, filtro por assunto e paginação (todos os artigos ficam no HTML; o script só mostra a página atual)
(function () {{
  var POR_PAGINA = 10;
  var bts = [].slice.call(document.querySelectorAll(".blog-filtros button")), cards = [].slice.call(document.querySelectorAll("#blog-grid [data-cat]"));
  var q = document.getElementById("blog-q"), pag = document.getElementById("blog-pag"), conta = document.getElementById("blog-conta"), vazio = document.getElementById("blog-vazio");
  var sem = function (t) {{ return (t || "").toLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g, ""); }};
  var texto = cards.map(function (k) {{ return sem(k.textContent) + " " + (k.getAttribute("data-busca") || ""); }});
  var url = new URL(location.href), cat = url.searchParams.get("assunto") || "", pagina = Math.max(1, parseInt(url.searchParams.get("pagina"), 10) || 1);
  q.value = url.searchParams.get("q") || "";
  function guardar() {{
    var u = new URL(location.href); u.search = "";
    if (q.value.trim()) u.searchParams.set("q", q.value.trim()); if (cat) u.searchParams.set("assunto", cat); if (pagina > 1) u.searchParams.set("pagina", pagina);
    history.replaceState(null, "", u.pathname + u.search);
  }}
  function mostrar(rolar) {{
    var termos = sem(q.value).split(/\\s+/).filter(Boolean);
    var achados = cards.filter(function (k, i) {{ return (!cat || k.getAttribute("data-cat") === cat) && termos.every(function (t) {{ return texto[i].indexOf(t) >= 0; }}); }});
    var total = Math.max(1, Math.ceil(achados.length / POR_PAGINA)); if (pagina > total) pagina = total;
    var ini = (pagina - 1) * POR_PAGINA, fim = ini + POR_PAGINA;
    cards.forEach(function (k) {{ k.hidden = true; }});
    achados.slice(ini, fim).forEach(function (k) {{ k.hidden = false; k.classList.add("in", "is-in"); k.style.opacity = 1; k.style.transform = "none"; }});
    bts.forEach(function (x) {{ x.setAttribute("aria-pressed", String(x.getAttribute("data-cat") === cat)); }});
    vazio.hidden = achados.length > 0;
    conta.textContent = (q.value.trim() || cat) ? achados.length + (achados.length === 1 ? " artigo encontrado" : " artigos encontrados") : cards.length + " artigos";
    var h = "";
    if (total > 1) {{
      h += '<button type="button" data-p="' + (pagina - 1) + '"' + (pagina === 1 ? " disabled" : "") + '>Anterior</button>';
      for (var n = 1; n <= total; n++) h += '<button type="button" data-p="' + n + '"' + (n === pagina ? ' aria-current="page"' : "") + ">" + n + "</button>";
      h += '<button type="button" data-p="' + (pagina + 1) + '"' + (pagina === total ? " disabled" : "") + '>Próxima</button>';
    }}
    pag.innerHTML = h; guardar();
    if (rolar) document.getElementById("blog-grid").scrollIntoView({{ behavior: "smooth", block: "start" }});
  }}
  bts.forEach(function (b) {{ b.addEventListener("click", function () {{ cat = b.getAttribute("data-cat"); pagina = 1; mostrar(false); }}); }});
  q.addEventListener("input", function () {{ pagina = 1; mostrar(false); }});
  pag.addEventListener("click", function (e) {{ var p = e.target.getAttribute && e.target.getAttribute("data-p"); if (!p || e.target.disabled) return; pagina = Number(p); mostrar(true); }});
  mostrar(false);
}})();
</script>'''
        lista = {"@context": "https://schema.org", "@type": "Blog", "name": "Blog da GONORTE", "url": SITE + "/blog/",
                 "publisher": {"@id": SITE + "/#organization"},
                 "blogPost": [{"@type": "BlogPosting", "headline": p["titulo_curto"], "url": f"{SITE}/blog/{p['slug']}/", "datePublished": data_iso(p["data"])} for p in posts]}
        meta = {"titulo": "Blog de milhas: custo do milheiro e transferências | GONORTE", "descricao": "Guias práticos sobre milhas, custo do milheiro, transferências bonificadas e como comprar e vender milhas com segurança.",
                "caminho": "/blog/", "menu": "blog", "migalha": "Blog"}
        if (RAIZ / "assets" / "og" / "blog.jpg").exists():
            meta["imagem"] = com_versao("/assets/og/blog.jpg")
        gravar("/blog/", montar({**meta, "cena": "banca"}, corpo, [lista]), gerados)
        urls.append(("/blog/", max(p["modificado"] for p in posts)))
        paginas_llms["/blog/"] = (meta["titulo"], meta["descricao"], "")

    # Cada artigo
    for i, p in enumerate(posts):
        outros = [q for q in posts if q is not p][:3]
        relacionados = "\n".join(cartao_post(q) for q in outros)
        corpo = f'''<article class="post">
  <div class="post-head wrap">
    {trilha([("Início", "/"), ("Blog", "/blog/"), (p["titulo_curto"], f"/blog/{p['slug']}/")])}
    <span class="pc-meta"><b>{html.escape(p["categoria"])}</b> · <time datetime="{p["data"]}">{data_br(p["data"])}</time>{atualizado_em(p)} · {p["leitura"]} min de leitura</span>
    <h1 data-split="80">{html.escape(p["titulo_curto"])}</h1>
    <p class="lead-p">{html.escape(p["resumo"])}</p>
    <div class="post-autor"><img src="/assets/r/fundador-96.webp" alt="" width="40" height="40"><span><b>Raphael Godinho</b><small>Sócio fundador da GONORTE · vende milhas há mais de 3 anos</small></span></div>
  </div>
  <figure class="post-capa wrap gx-reveal"><img sizes="(max-width: 767px) 100vw, 992px" src="{p["imagem"]}" alt="{html.escape(p["imagem_alt"], quote=True)}"{dimensoes(p["imagem"])} fetchpriority="high"></figure>
  <div class="post-corpo wrap">
{p["corpo"].rstrip()}{leia_tambem(p["slug"], p.get("leia", ""))}
  </div>
</article>
<section class="sec off" aria-labelledby="mais-titulo">
  <div class="wrap"><h2 id="mais-titulo" class="h2" data-split>Continue lendo</h2><div class="post-grid tres">{relacionados}</div></div>
</section>
{cta_do_post(p)}'''
        artigo = {"@context": "https://schema.org", "@type": "BlogPosting", "headline": p["titulo_curto"], "description": p["resumo"],
                  "datePublished": data_iso(p["data"]), "dateModified": data_iso(p["modificado"]), "inLanguage": "pt-BR",
                  "image": SITE + p["imagem"], "mainEntityOfPage": f"{SITE}/blog/{p['slug']}/",
                  "author": {"@type": "Person", "@id": SITE + "/#fundador", "name": "Raphael Godinho", "url": SITE + "/sobre/#fundador"}, "publisher": {"@id": SITE + "/#organization"}}
        migalhas = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Início", "item": SITE + "/"},
            {"@type": "ListItem", "position": 2, "name": "Blog", "item": SITE + "/blog/"},
            {"@type": "ListItem", "position": 3, "name": p["titulo_curto"], "item": f"{SITE}/blog/{p['slug']}/"}]}
        meta = {"titulo": p["titulo"], "descricao": p["descricao"], "caminho": f"/blog/{p['slug']}/", "menu": "blog",
                "og_tipo": "article", "imagem": p["imagem"], "preload": p["imagem"], "classe": "pagina artigo"}
        gravar(meta["caminho"], montar(meta, corpo, [artigo, migalhas], utm_padrao="blog_" + p["slug"].replace("-", "_")), gerados)
        urls.append((meta["caminho"], p["modificado"]))
        paginas_llms[meta["caminho"]] = (p["titulo"], p["descricao"], f'<h1>{html.escape(p["titulo_curto"])}</h1><p>{html.escape(p["resumo"])}</p>' + p["corpo"])

    # Atalhos para outros sites (ex.: /educacao/ -> educacao.gonorte.com.br): fora do sitemap
    for caminho, (nome, destino, utm) in ATALHOS.items():
        com_origem = html.escape(url_com_utm(destino, utm), quote=True)
        gravar(caminho, f'''<!doctype html>
<!-- Página GERADA por ferramentas/gerar_site.py (ATALHOS): não edite este arquivo. -->
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(nome)} | GONORTE</title>
<meta name="robots" content="noindex, follow">
<link rel="canonical" href="{destino}">
<meta http-equiv="refresh" content="0; url={com_origem}">
</head>
<body>
<p>Abrindo o <a href="{com_origem}">{html.escape(nome)}</a>.</p>
</body>
</html>
''', gerados)

    # Mapa do site
    # lastmod em todas as URLs: último commit que mudou a fonte da página ou do artigo (data_da_fonte), determinístico
    # para a CI, que gera de novo e compara (o checkout da CI precisa do histórico inteiro: fetch-depth: 0)
    linhas = "\n".join(f"  <url><loc>{SITE}{u}</loc><lastmod>{d}</lastmod></url>" for u, d in urls)
    (RAIZ / "sitemap.xml").write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{linhas}\n</urlset>\n', encoding="utf-8")
    gerados.append("sitemap.xml")
    gravar_llms(urls, paginas_llms, gerados)
    print("\n".join(gerados))


if __name__ == "__main__":
    principal()
