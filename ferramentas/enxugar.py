"""Tira de cada página o CSS e os ícones que ela não usa (o CSS comum vai inteiro dentro do HTML, com o estilo de todas).

Conservador de propósito: uma regra só sai se TODOS os seletores dela pedem uma classe ou id que não aparece em lugar
nenhum da página nem dos scripts de assets/ (busca por texto simples: classe montada por JavaScript também conta).
Regra sem classe (body, h1, :root) fica sempre. gerar_site.py chama enxugar() ao gravar."""
import re
from functools import lru_cache
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent


@lru_cache(maxsize=None)
def _scripts() -> str:
    return "\n".join(f.read_text("utf-8") for f in sorted((RAIZ / "assets").glob("**/*.js")) if f.name != "hero-3d.js") + ' is-3d '


@lru_cache(maxsize=None)
def _regras(css: str) -> list:
    """[(seletor ou @regra, corpo)]; em @media e @supports o corpo é outra lista."""
    out, i = [], 0
    while i < len(css):
        a = css.find("{", i)
        pv = css.find(";", i)
        if pv != -1 and (a == -1 or pv < a) and css[i:pv].strip().startswith("@"):
            out.append((css[i:pv + 1], None)); i = pv + 1; continue
        if a == -1:
            break
        n, j, aspas = 1, a + 1, ""
        while n:
            c = css[j]
            if aspas:
                aspas = "" if c == aspas and css[j - 1] != "\\" else aspas
            elif c in "\"'":
                aspas = c
            elif c == "{":
                n += 1
            elif c == "}":
                n -= 1
            j += 1
        sel, corpo = css[i:a].strip(), css[a + 1:j - 1]
        out.append((sel, _regras(corpo) if sel.startswith(("@media", "@supports")) else corpo)); i = j
    return out


def _separa(sel: str) -> list[str]:
    """Seletores da lista, sem quebrar as vírgulas de dentro de :is(), :not() e :where()."""
    partes, n, ini = [], 0, 0
    for k, c in enumerate(sel):
        n += (c == "(") - (c == ")")
        if c == "," and not n:
            partes.append(sel[ini:k]); ini = k + 1
    return partes + [sel[ini:]]


def _usa(sel: str, tem) -> bool:
    fixo = re.sub(r"\[[^\]]*\]", "", sel)
    while "(" in fixo:  # o que está em :not(), :is() e :where() não é obrigatório: não serve para descartar
        novo = re.sub(r"\([^()]*\)", "", fixo)
        if novo == fixo:
            return True
        fixo = novo
    return all(tem(nome) for nome in re.findall(r"[.#]([A-Za-z_][\w-]*)", fixo))


def _filtra(regras: list, tem) -> str:
    out = []
    for sel, corpo in regras:
        if corpo is None:
            out.append(sel)
        elif isinstance(corpo, list):
            dentro = _filtra(corpo, tem)
            out.append(f"{sel}{{{dentro}}}" if dentro else "")
        elif sel.startswith("@"):
            out.append(f"{sel}{{{corpo}}}")
        else:
            fica = [s for s in _separa(sel) if _usa(s, tem)]
            out.append(f"{','.join(fica)}{{{corpo}}}" if fica else "")
    return "".join(out)


def enxugar(pagina: str) -> str:
    m = re.search(r"<style>(.*?)</style>", pagina, re.S)  # o primeiro é o CSS comum; os da própria página ficam como estão
    if not m:
        return pagina
    antes, css, depois = pagina[:m.start(1)], m.group(1), pagina[m.end(1):]
    texto = antes + depois + _scripts()
    visto: dict[str, bool] = {}
    def tem(nome: str) -> bool:
        if nome not in visto:
            visto[nome] = nome in texto
        return visto[nome]
    css = _filtra(_regras(css), tem)
    # animações que nenhuma regra (nem a página) chama mais
    for nome in set(re.findall(r"@keyframes ([\w-]+)\{", css)):
        if len(re.findall(rf"(?<![\w-]){re.escape(nome)}(?![\w-])", css)) == 1 and nome not in texto:
            css = re.sub(rf"@keyframes {re.escape(nome)}\{{(?:[^{{}}]*\{{[^{{}}]*\}})*[^{{}}]*\}}", "", css)
    sem = re.sub(r"<symbol\b.*?</symbol>", "", depois, flags=re.S) + _scripts()
    depois = re.sub(r'\s*<symbol\b[^>]*\bid="([^"]+)".*?</symbol>', lambda s: s.group(0) if s.group(1) in sem else "", depois, flags=re.S)
    return antes + css + depois
