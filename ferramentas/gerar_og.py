#!/usr/bin/env python3
"""Imagem de prévia do link (og:image) de cada página: assets/og/<nome>.jpg, 1200x630.

Usa o modelo ferramentas/og-image.html (o mesmo da og-image.png da home) com o título e a descrição de cada página de
_fontes/paginas/ e da lista do blog. O gerar_site.py usa a imagem quando ela existe e a página não tem "imagem:".
Páginas fora do índice (noindex), a home (fica com a og-image.png) e a 404 ficam de fora.

Uso (precisa de Pillow e de um Chromium sem cabeça; CHROME aponta para o executável):
  /home/deploy/balcao_gomilhasx-app/.venv/bin/python ferramentas/gerar_og.py
  python3 ferramentas/gerar_site.py
"""
import html
import os
import re
import subprocess
import tempfile
from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).resolve().parents[1]
MODELO = RAIZ / "ferramentas" / "og-image.html"
DESTINO = RAIZ / "assets" / "og"
CHROME = os.environ.get("CHROME", str(Path.home() / ".cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell"))
FORA = {"inicio", "404", "links"}
BLOG = ("Blog de milhas: guias de custo, compra e venda",
        "Guias práticos sobre milhas, custo do milheiro, transferências bonificadas e como comprar e vender milhas com segurança.")


def meta_da_fonte(texto: str) -> dict:
    m = re.match(r"\s*<!--(.*?)-->", texto, re.S)
    meta = {}
    for linha in (m.group(1) if m else "").splitlines():
        if ":" in linha:
            k, v = linha.split(":", 1)
            meta[k.strip()] = v.strip()
    return meta


def pagina(titulo: str, descricao: str) -> str:
    modelo = MODELO.read_text(encoding="utf-8")
    modelo = re.sub(r"<h1>.*?</h1>", f"<h1>{html.escape(titulo)}</h1>", modelo, count=1, flags=re.S)
    modelo = re.sub(r"<p>.*?</p>", f"<p>{html.escape(descricao)}</p>", modelo, count=1, flags=re.S)
    # descrição em até duas linhas, abaixo de um título de até duas linhas
    return modelo.replace("</style>", "p { width: 1040px; line-height: 1.4; }\n</style>", 1)


def capturar(conteudo: str, saida: Path) -> None:
    # o HTML temporário fica em ferramentas/ para os caminhos ../assets/ do modelo continuarem valendo
    with tempfile.NamedTemporaryFile("w", suffix=".html", dir=MODELO.parent, encoding="utf-8", delete=False) as tmp:
        tmp.write(conteudo)
    png = saida.with_suffix(".png")
    try:
        subprocess.run([CHROME, "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--window-size=1200,630",
                        "--virtual-time-budget=3000", f"--screenshot={png}", Path(tmp.name).as_uri()],
                       check=True, capture_output=True, timeout=90)
        Image.open(png).convert("RGB").save(saida, "JPEG", quality=86, optimize=True, progressive=True)
    finally:
        Path(tmp.name).unlink(missing_ok=True)
        png.unlink(missing_ok=True)


def principal() -> None:
    DESTINO.mkdir(parents=True, exist_ok=True)
    itens = [("blog", *BLOG)]
    for f in sorted((RAIZ / "_fontes" / "paginas").glob("*.html")):
        meta = meta_da_fonte(f.read_text(encoding="utf-8"))
        if f.stem in FORA or "noindex" in meta.get("robots", "") or meta.get("imagem"):
            continue
        itens.append((f.stem, meta["titulo"].split(" | ")[0], meta["descricao"]))
    for nome, titulo, descricao in itens:
        capturar(pagina(titulo, descricao), DESTINO / f"{nome}.jpg")
        print(f"assets/og/{nome}.jpg")


if __name__ == "__main__":
    principal()
