"""Cenas ilustradas do topo: uma por página, cada uma num lugar do aeroporto, com personagens próprios.
Na página, o cabeçalho leva `cena: nome`; gerar_site.py põe o desenho no fim do topo; o fundo é o azul da marca em todas.
Desenho de 1200x190: no celular aparece só o miolo (x de 315 a 885), então o principal fica no meio."""
T, O, R, A, V, B = "#2bb3a3", "#d9a441", "#e8705a", "#6f9bd1", "#8d6bd1", "#f4f6fa"
CLARA, MEDIA, ESCURA = "#f2c6a0", "#c98d62", "#8a5a3c"
AVIAO = "M3 9l8 1.200L7.500 2.500H10l6 8 5.200.3c1.200.1 1.800.7 1.800 1.200s-.6 1.100-1.800 1.200L16 13.500l-6 8H7.500L11 13.800l-8 1.200L1.500 17.500H0L1 12 0 6.500h1.500z"
CHAO = 178


def ret(x, y, w, h, c, r=6, extra=""): return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{c}"{extra}/>'
def circ(x, y, r, c, extra=""): return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"{extra}/>'
def linha(d, c, w=4, extra=""): return f'<path d="{d}" stroke="{c}" stroke-width="{w}" fill="none"{extra}/>'
def texto(x, y, t, tam, c, extra=""): return f'<text x="{x}" y="{y}" font-size="{tam}" font-weight="700" fill="{c}" text-anchor="middle"{extra}>{t}</text>'
def g(classe, s): return f'<g class="{classe}">{s}</g>'
def aviao(x, y, e=3, c="#fff", rot=0): return g("cn-voa", f'<path transform="translate({x} {y}) rotate({rot}) scale({e})" fill="{c}" d="{AVIAO}"/>')
def nuvem(x, y, e=1, o=.5): return f'<path class="cn-nuvem" transform="translate({x} {y}) scale({e})" fill="#fff" opacity="{o}" d="M14 30a14 14 0 0 1 3-27 20 20 0 0 1 37 4 12 12 0 0 1 5 23z"/>'


def gente(x, cor, pele=CLARA, cab="#102442", esq="M-13-62L-25-40", dir="M13-62L25-40", chapeu="", mao="", e=1.0, y=CHAO):
    """Pessoa de pé em (x, y): dois braços (esq, dir), chapéu opcional e algo na mão (coordenadas da pessoa)."""
    ch = {"quepe": '<path d="M-17-94h34l-3-9h-28z" fill="#4f86c6"/><path d="M-15-94h30v4h-30z" fill="#ffd98a"/>', "palha": '<ellipse cy="-97" rx="23" ry="5" fill="#f3d9a4"/><path d="M-13-98c0-14 26-14 26 0z" fill="#e6c27a"/>',
          "fone": '<path d="M-16-88a16 16 0 0 1 32 0" stroke="#102442" stroke-width="4" fill="none"/><rect x="-20" y="-92" width="8" height="12" rx="4" fill="#ffc83d"/><rect x="12" y="-92" width="8" height="12" rx="4" fill="#ffc83d"/>',
          "capacete": '<path d="M-17-91c0-20 34-20 34 0z" fill="#ffc83d"/><path d="M-20-92h40v4h-40z" fill="#e0a82a"/>'}.get(chapeu, "")
    bracos = "".join(f'<path d="{d}" stroke="{cor}" stroke-width="9" fill="none"/>' for d in (esq, dir))
    return (f'<g transform="translate({x} {y}) scale({e})"><rect x="-12" y="-26" width="10" height="26" rx="4" fill="#0b1526"/><rect x="2" y="-26" width="10" height="26" rx="4" fill="#0b1526"/>'
            f'<rect x="-17" y="-72" width="34" height="50" rx="15" fill="{cor}"/>{bracos}<circle cy="-88" r="15" fill="{pele}"/><path d="M-15-91c1-14 29-16 30 0-6-5-22-6-30 0z" fill="{cab}"/>{ch}{mao}</g>')


def mala(x, c=O, y=CHAO, e=1.0, t=""):
    return (f'<g transform="translate({x} {y}) scale({e})"><path d="M-8-44v-15h16v15" stroke="#dbe6f6" stroke-width="4" fill="none"/><rect x="-19" y="-44" width="38" height="40" rx="7" fill="{c}"/>'
            + (texto(0, -18, t, 16, "#102442") if t else '<path d="M-8-40v32M8-40v32" stroke="#102442" stroke-opacity=".3" stroke-width="3"/>') + '<circle cx="-11" cy="-2" r="4" fill="#dbe6f6"/><circle cx="11" cy="-2" r="4" fill="#dbe6f6"/></g>')


def palmeira(x, y=CHAO, e=1.0):
    return f'<g transform="translate({x} {y}) scale({e})"><path d="M0 0c6-34 4-62-6-92" stroke="#7a5230" stroke-width="8" fill="none"/><g fill="#1f8a5b"><path d="M-6-92c-30-14-46 0-52 14 18-6 36-8 52-14z"/><path d="M-6-92c26-18 46-6 54 8-20-4-36-4-54-8z"/><path d="M-6-92c-6-26-26-32-38-26 16 6 28 14 38 26z"/><path d="M-6-92c6-24 24-32 38-24-16 4-28 12-38 24z"/></g></g>'


def balcao(x, w, c, placa, topo="#ffd98a", h=52, corp="#ffc83d"):
    """Balcão de atendimento com placa em cima."""
    return ret(x, CHAO - h, w, h, c, 8) + ret(x - 6, CHAO - h - 7, w + 12, 9, topo, 4) + (ret(x + w / 2 - len(placa) * 6.5 - 12, 14, len(placa) * 13 + 24, 30, corp, 6) + texto(x + w / 2, 35, placa, 18, "#102442") if placa else "")


def painel(x, y, w, linhas, fundo="#0b1526", c="#ffd98a", alt=20):
    return ret(x, y, w, len(linhas) * alt + 14, fundo, 8) + "".join(f'<text x="{x + 12}" y="{y + 22 + i * alt}" font-size="14" font-weight="600" fill="{c}"{" class=\"cn-pisca\"" if i == len(linhas) - 1 else ""}>{l}</text>' for i, l in enumerate(linhas))


def janelas(c, o=.5, passo=150): return "".join(ret(x, 24, 118, 96, c, 12, f' opacity="{o}"') for x in range(16, 1200, passo))
def esteira(x, w): return ret(x, CHAO - 22, w, 16, "#8fa6c4", 8) + "".join(circ(i, CHAO - 14, 4, "#102442") for i in range(x + 14, x + w, 30))
def moeda(x, y, t="R$", r=16, c="#ffc83d"): return g("cn-sobe", circ(x, y, r, c) + texto(x, y + r * .36, t, r * 1.02, "#102442"))
def tablet(t="#5fe592"): return f'<rect x="20" y="-56" width="26" height="34" rx="4" fill="#0b1526"/><path d="M25-34l5-7 5 4 6-10" stroke="{t}" stroke-width="3" fill="none"/>'
def cadeiras(x, n, c="#254f82"): return "".join(ret(x + i * 46, CHAO - 54, 40, 34, c, 8) for i in range(n)) + ret(x, CHAO - 20, n * 46 - 6, 9, c, 4) + linha(f"M{x + 12} {CHAO - 10}v10M{x + n * 46 - 18} {CHAO - 10}v10", "#8fa6c4", 5)
def predios(c, luz="#ffd98a"):
    s = ""
    for i, (x, w, h) in enumerate([(0, 60, 60), (66, 48, 96), (120, 70, 50), (200, 52, 84), (258, 64, 62), (880, 56, 70), (942, 70, 100), (1018, 50, 58), (1074, 62, 88), (1142, 60, 54)]):
        s += ret(x, CHAO - h, w, h, c, 3) + "".join(ret(x + 10 + k * 16, CHAO - h + 12 + (k + i) % 3 * 14, 7, 8, luz, 1) for k in range(w // 18))
    return s


P, E = "M13-62L36-82", "M-13-62L-36-82"  # braço direito e esquerdo levantados
DF, EF = "M13-62L36-52", "M-13-62L-36-52"  # braços para a frente

def cabine_piloto():
    vidro = '<path d="M250 0h700l-60 92H310z" fill="#7fb7e6"/><path d="M250 92c120-30 240 6 380-10s180-10 320 4v10H250z" fill="#3c6f9f"/>' + nuvem(430, 18, 1.1, .8) + nuvem(700, 8, 1.4, .7) + '<path d="M600 0v96" stroke="#14263d" stroke-width="12"/>'
    mostr = "".join(circ(x, 128, 17, "#0b1526") + circ(x, 128, 17, "none", ' stroke="#8fa6c4" stroke-width="3"') + f'<g style="transform-origin:{x}px 128px" class="cn-ponteiro">' + linha(f"M{x} 128v-12", c, 3) + "</g>" for x, c in ((360, "#5fe592"), (410, "#ffc83d"), (790, "#5fe592"), (840, "#e8705a")))
    tela = ret(510, 104, 180, 52, "#0b1526", 8) + linha("M524 142l26-14 22 8 30-22 26 8 40-16", "#5fe592", 4, ' class="cn-pisca"')
    return vidro + ret(0, 96, 1200, 94, "#1d3350", 0) + mostr + tela + gente(300, B, CLARA, dir=DF, chapeu="quepe", y=200, e=1.15) + gente(905, B, ESCURA, "#1a120c", esq=EF, chapeu="quepe", y=200, e=1.15)
def praia(): return circ(600, 96, 46, "#ffd24d") + ret(0, 110, 1200, 50, "#2bb3a3", 0) + '<path d="M0 142c200-22 420 10 640-6s380-6 560 4v50H0z" fill="#f3d9a4"/>' + aviao(720, 14, 3.4, "#fff", -8) + palmeira(350, 180, 1.1) + palmeira(880, 182, 1.25) + palmeira(120, 180, 1.3) + gente(520, R, ESCURA, "#1a120c", esq=E, dir="M13-62L28-44", chapeu="palha") + gente(600, T, CLARA, "#5b3a1e", esq="M-13-62L-28-44", dir=P, chapeu="palha") + mala(660, O) + mala(470, A) + gente(1010, V, MEDIA, dir=P) + ret(200, 160, 70, 9, R, 4) + ret(1060, 162, 80, 9, T, 4)
def checkin(): return janelas("#6fa6d8", .22) + painel(700, 2, 176, ["GIG  COTAÇÃO", "LIS  LUCRO OK"]) + balcao(520, 130, "#1d4a7d", "AGÊNCIA") + gente(585, O, CLARA, "#5b3a1e", esq="M-13-62L-28-52", dir="M13-62L28-52", y=150) + ret(520, 126, 130, 52, "#1d4a7d", 8) + ret(514, 119, 142, 9, "#ffd98a", 4) + gente(470, R, MEDIA, dir=DF) + mala(430, T) + gente(375, A, ESCURA, "#1a120c") + mala(338, O) + gente(730, V, CLARA, esq=EF, mao="") + mala(775, R) + gente(200, T, CLARA) + gente(980, O, ESCURA, "#1a120c", esq=E) + mala(1030, A)
def aviao_corte():
    f = '<path d="M180 150c-60-4-90-30-60-50 60-44 200-60 330-60h520c70 0 130-36 160-40l-22 76c-8 48-60 74-140 74z" fill="#f4f6fa"/><path d="M180 150c-60-4-90-30-60-50l40-22c20 40 70 56 120 72z" fill="#c9d6ea"/>'
    jan = "".join(ret(x, 62, 26, 32, "#7fb7e6", 11) for x in range(330, 1000, 52)); gentes = "".join(circ(x, 86, 9, p) for x, p in ((395, CLARA), (499, ESCURA), (603, MEDIA), (707, CLARA), (811, ESCURA)))
    return nuvem(60, 20, 1.6, .35) + nuvem(1060, 90, 1.8, .3) + f + jan + gentes + ret(330, 110, 200, 12, "#102442", 4) + ret(540, 110, 200, 12, "#1d4a7d", 4) + ret(750, 110, 220, 12, O, 4) + '<path d="M540 140l-120 50h90l130-50z" fill="#9db7d6"/>'
def pista_amanhecer(): return circ(600, 150, 70, "#ffd24d") + '<path d="M0 150h1200v40H0z" fill="#22324a"/>' + linha("M0 172h1200", "#ffd98a", 5, ' stroke-dasharray="40 30"') + aviao(660, 20, 4.6, "#fff", -16) + gente(560, O, CLARA, "#102442", esq=E, dir=P) + gente(470, T, MEDIA, chapeu="fone", dir=DF) + mala(420, R) + predios("#16365c")
def radar():
    r = circ(600, 190, 150, "#0b1526") + "".join(circ(600, 190, k, "none", ' stroke="#2f9c7c" stroke-width="2" opacity=".7"') for k in (50, 100, 148)) + '<g class="cn-gira" style="transform-origin:600px 190px"><path d="M600 190L600 42A148 148 0 0 1 690 72z" fill="#5fe592" opacity=".35"/></g>' + circ(540, 112, 5, "#ffc83d", ' class="cn-pisca"') + circ(676, 126, 5, "#5fe592", ' class="cn-pisca"')
    torre = '<path d="M150 190l10-90h60l10 90z" fill="#2c4f78"/><path d="M130 56h120l-18 46h-84z" fill="#7fd6c2"/><path d="M122 46h136v12H122z" fill="#2c4f78"/>' + linha("M190 46V14", "#8fa6c4", 4) + circ(190, 12, 6, R, ' class="cn-pisca"')
    return torre + r + gente(410, T, CLARA, "#5b3a1e", dir=DF, chapeu="fone") + gente(795, O, ESCURA, "#1a120c", esq=EF, chapeu="fone") + aviao(960, 40, 3.6, "#fff", -10)
def bagagens(): return janelas("#6fa6d8", .22) + esteira(0, 1200) + g("cn-esteira", "".join(mala(x, c, CHAO - 22, 1.05, t) for x, c, t in ((120, T, "R$"), (330, O, "MIL"), (520, R, "R$"), (720, A, "MIL"), (930, T, "R$"), (1110, O, "MIL")))) + gente(430, B, MEDIA, "#1a120c", dir=DF, mao=tablet(), y=186) + gente(640, O, CLARA, esq=E, y=186)
def saguao(): return janelas("#6fa6d8", .22) + aviao(820, 34, 3) + balcao(560, 110, "#1d4a7d", "COMECE AQUI") + gente(615, T, CLARA, "#5b3a1e", esq="M-13-62L-26-54", dir=P, y=150) + ret(560, 126, 110, 52, "#1d4a7d", 8) + ret(554, 119, 122, 9, "#ffd98a", 4) + gente(480, R, ESCURA, "#1a120c", dir=P) + mala(436, O) + gente(740, A, CLARA) + mala(785, V) + cadeiras(180, 3, "#254f82") + cadeiras(930, 4, "#254f82")
def onibus():
    o = ret(430, 62, 340, 100, "#ffc83d", 18) + "".join(ret(448 + i * 62, 76, 50, 36, "#7fb7e6", 7) + circ(473 + i * 62, 100, 10, p) for i, p in enumerate((CLARA, ESCURA, MEDIA, CLARA, ESCURA))) + ret(430, 122, 340, 8, "#102442", 0) + texto(600, 150, "GRUPO GONORTE", 17, "#102442") + "".join(circ(x, 164, 19, "#102442") + circ(x, 164, 8, "#8fa6c4") for x in (495, 705))
    return '<path d="M0 140c200-60 380 0 600-20s420-30 600 10v60H0z" fill="#1b4473"/>' + circ(960, 52, 26, "#ffd24d") + o + gente(385, R, ESCURA, "#1a120c", dir=P) + gente(330, T, CLARA, esq=E) + gente(815, V, MEDIA, esq=E, dir=P) + gente(868, A, CLARA, "#5b3a1e") + palmeira(150) + palmeira(1080) + gente(240, O, MEDIA, dir=P)
def raiox(perigo):
    c = "#ff6b5e" if perigo else "#5fe592"; dentro = (texto(600, 112, "GOLPE!", 26, c, ' class="cn-pisca"') if perigo else linha("M572 104l16 16 34-36", c, 8))
    return esteira(200, 800) + ret(500, 40, 200, 118, "#2c4f78", 14) + ret(518, 56, 164, 78, "#0b1526", 8) + dentro + circ(600, 30, 9, c, ' class="cn-pisca"') + mala(400, R if perigo else T, CHAO - 22) + mala(800, O, CHAO - 22) + gente(330, A, ESCURA, "#1a120c", chapeu="quepe", dir=P if perigo else DF, y=186) + gente(880, T, CLARA, esq=E if perigo else "M-13-62L-25-40", y=186) + gente(120, V, CLARA) + gente(1080, O, MEDIA)
def informacoes(): return janelas("#6fa6d8", .22) + balcao(535, 130, "#1d4a7d", "INFORMAÇÕES") + gente(600, V, CLARA, "#5b3a1e", esq=E, dir=P, y=150) + ret(535, 126, 130, 52, "#1d4a7d", 8) + ret(529, 119, 142, 9, "#ffd98a", 4) + "".join(g("cn-sobe", circ(x, y, 17, B) + texto(x, y + 8, "?", 22, "#1d4a7d")) for x, y in ((470, 52), (400, 76), (735, 54), (800, 80))) + gente(440, R, ESCURA, "#1a120c", dir=DF) + gente(770, T, CLARA, esq=EF) + gente(360, O, MEDIA) + mala(850, O) + cadeiras(130, 4, "#254f82") + cadeiras(940, 4, "#254f82")
def loja(nome, cor, prat, vende):
    it = "".join(ret(x, 56 + j * 36, 24, 24, [O, R, A, T][(i + j) % 4], 5) for j in range(2) for i, x in enumerate(list(range(330, 500, 38)) + list(range(718, 880, 38))))
    return ret(310, 10, 580, 168, prat, 12) + it + linha("M322 84h180M322 120h180M706 84h180M706 120h180", "#fff", 4, ' opacity=".5"') + balcao(530, 140, cor, nome) + gente(600, cor, CLARA, "#5b3a1e", esq="M-13-62L-30-54", dir="M13-62L30-54", y=150) + ret(530, 126, 140, 52, cor, 8) + ret(524, 119, 152, 9, "#ffd98a", 4) + gente(470, O, ESCURA, "#1a120c", dir=DF) + moeda(540, 92) + gente(735, A, MEDIA, esq=EF) + mala(790, T, t="MIL") + gente(180, V, CLARA) + mala(225, R) + gente(1010, T, ESCURA, "#1a120c") + (moeda(660, 92) if vende else mala(415, R))
def vip():
    pol = lambda x, c: ret(x, 126, 74, 40, c, 14) + ret(x - 8, 110, 18, 58, c, 9) + ret(x + 64, 110, 18, 58, c, 9)
    cart = lambda x, y, c, r: g("cn-sobe", f'<g transform="translate({x} {y}) rotate({r})">' + ret(-36, -23, 72, 46, c, 7) + ret(-26, -10, 14, 11, "#ffd98a", 2) + linha("M-26 12h40", "#fff", 3, ' opacity=".7"') + "</g>")
    return ret(0, 168, 1200, 22, "#122c4f", 0) + "".join(linha(f"M{x} 0v34", "#8fa6c4", 3) + circ(x, 42, 11, "#ffd98a") for x in (380, 600, 820)) + cart(480, 84, "#1d4a7d", -10) + cart(600, 74, "#3a3a3f", 4) + cart(720, 84, "#8d2f4b", 10) + pol(350, "#2c5fa8") + pol(770, "#2c5fa8") + gente(530, O, CLARA, dir=P) + gente(670, T, ESCURA, "#1a120c", esq=E) + pol(120, "#254f82") + pol(1000, "#254f82")
def cambio(nome, linhas, cor, extra=""): return ret(430, 8, 340, 170, cor, 12) + ret(430, 8, 340, 32, "#ffc83d", 10) + texto(600, 31, nome, 17, "#102442") + painel(450, 50, 150, linhas) + ret(620, 50, 130, 76, "#cfe3f5", 8) + gente(685, T, CLARA, "#5b3a1e", esq="M-13-62L-28-50", dir="M13-62L28-50", y=152) + ret(430, 126, 340, 52, cor, 6) + ret(424, 120, 352, 9, "#ffd98a", 4) + gente(385, R, ESCURA, "#1a120c", dir=P) + gente(820, A, MEDIA, esq=EF) + mala(865, O) + extra + gente(200, O, CLARA) + mala(160, T) + gente(1020, V, ESCURA, "#1a120c", esq=E) + predios("#1a5a48")[:0]
def abastece():
    av = '<path d="M520 120c-40 0-60-22-40-36 30-22 110-26 190-26h200c40 0 74-24 92-28l-14 50c-6 28-36 40-80 40z" fill="#f4f6fa"/>' + "".join(ret(x, 74, 14, 16, "#7fb7e6", 6) for x in range(560, 830, 28)) + linha("M600 120v44M800 120v44", "#8fa6c4", 6) + circ(600, 170, 9, "#102442") + circ(800, 170, 9, "#102442")
    cam = ret(300, 104, 120, 54, "#ffc83d", 24) + texto(360, 138, "+BÔNUS", 20, "#102442") + ret(420, 116, 42, 42, R, 8) + ret(434, 122, 22, 16, "#cfe3f5", 3) + "".join(circ(x, 164, 13, "#102442") for x in (330, 390, 442))
    return circ(1020, 46, 24, "#ffd24d") + ret(0, 176, 1200, 14, "#22324a", 0) + av + cam + linha("M420 112c40-30 70-10 108-2", "#102442", 6) + gente(505, O, MEDIA, "#1a120c", chapeu="capacete", dir=P, e=.85) + moeda(560, 26, "P", 13) + moeda(620, 20, "P", 13) + gente(180, T, CLARA, chapeu="capacete", dir=P)
def hangar(): return '<path d="M200 190V70Q600-50 1000 70v120z" fill="#23405f"/><path d="M240 190V84Q600-20 960 84v106z" fill="#16293f"/>' + aviao(640, 60, 6.5, "#dbe6f6") + ret(470, 84, 76, 92, B, 6) + "".join(linha(f"M482 {104 + i * 17}l5 5 9-10", "#12803f", 4) + linha(f"M504 {106 + i * 17}h32", "#8fa6c4", 4) for i in range(4)) + gente(420, O, CLARA, chapeu="capacete", dir=DF) + gente(590, T, ESCURA, "#1a120c", chapeu="capacete", esq=EF) + ret(840, 150, 50, 28, R, 5)
def bolsa(): return janelas("#6fa6d8", .22) + ret(470, 16, 260, 112, "#0b1526", 12) + "".join(ret(490 + i * 30, 112 - h, 18, h, c, 3) for i, (h, c) in enumerate(((24, A), (38, T), (30, A), (52, T), (46, O), (66, T), (80, O)))) + linha("M494 84l34-14 30 6 30-22 30 6 30-22 34-12", "#5fe592", 4, ' class="cn-pisca"') + gente(430, V, CLARA, "#5b3a1e", dir=P) + gente(770, O, ESCURA, "#1a120c", esq=EF) + mala(820, T, t="MIL") + mala(380, R, t="MIL") + gente(180, T, MEDIA) + gente(1000, A, CLARA)
def embarque_cpf(): return janelas("#6fa6d8", .22) + "".join(ret(x, 88, 10, 90, "#8fa6c4", 4) for x in (440, 560, 680, 800)) + "".join(linha(f"M{x + 10} 112h110", R, 6) for x in (440, 560, 680)) + "".join(gente(x, c, p, cb) + ret(x - 22, 40, 44, 22, B, 5) + texto(x, 56, t, 12, "#102442") for x, c, p, cb, t in ((380, T, CLARA, "#102442", "CPF 1"), (500, O, ESCURA, "#1a120c", "CPF 2"), (620, R, MEDIA, "#102442", "CPF 3"), (740, V, CLARA, "#5b3a1e", "CPF 4"), (850, A, ESCURA, "#1a120c", "CPF 5"))) + mala(160, O) + mala(1050, T)
def comando(): return ret(330, 12, 540, 104, "#0b1526", 12) + "".join(ret(346 + i * 130, 26, 118, 76, "#14304f", 6) for i in range(4)) + linha("M358 86l22-20 20 10 26-26 24 10", "#5fe592", 4) + circ(535, 64, 24, "none", ' stroke="#ffc83d" stroke-width="8" stroke-dasharray="100 60"') + "".join(ret(624 + i * 22, 90 - h, 13, h, O, 2) for i, h in enumerate((20, 36, 28, 50))) + texto(795, 72, "R$", 30, "#5fe592", ' class="cn-pisca"') + ret(380, 136, 440, 42, "#274a72", 8) + gente(450, R, CLARA, chapeu="fone", dir=P, y=188) + gente(600, T, ESCURA, "#1a120c", chapeu="fone", y=188) + gente(750, V, MEDIA, chapeu="fone", esq=E, y=188)
def copiloto():
    robo = '<g transform="translate(690 178)"><rect x="-26" y="-70" width="52" height="52" rx="14" fill="#f4f6fa"/><rect x="-22" y="-112" width="44" height="36" rx="12" fill="#f4f6fa"/><circle cx="-9" cy="-94" r="5" fill="#d97757"/><circle cx="9" cy="-94" r="5" fill="#d97757"/><path d="M0-112v-12" stroke="#8fa6c4" stroke-width="4"/><circle cy="-127" r="5" fill="#d97757" class="cn-pisca"/><path d="M-26-56L-46-44M26-56L44-78" stroke="#dbe6f6" stroke-width="10" fill="none"/><rect x="-16" y="-20" width="11" height="20" rx="4" fill="#8fa6c4"/><rect x="5" y="-20" width="11" height="20" rx="4" fill="#8fa6c4"/><path d="M-12-44h24M-12-34h16" stroke="#d97757" stroke-width="4"/></g>'
    return janelas("#6fa6d8", .22) + gente(510, T, CLARA, "#5b3a1e", dir=P) + ret(535, 14, 130, 40, B, 12) + '<path d="M560 54l-8 14 22-14z" fill="#f4f6fa"/>' + texto(600, 40, "Meu lucro?", 18, "#102442") + robo + ret(740, 14, 124, 40, "#d97757", 12) + '<path d="M752 54l-12 16 28-16z" fill="#d97757"/>' + texto(802, 40, "Já calculei!", 17, "#fff") + mala(440, O) + cadeiras(160, 4, "#254f82") + cadeiras(930, 4, "#254f82")
def banca():
    rev = "".join(ret(x, y, 34, 44, c, 3) + ret(x + 5, y + 6, 24, 6, "#fff", 1) + circ(x + 17, y + 28, 7, "#fff", ' opacity=".7"') for (x, y, c) in ((456, 54, R), (498, 54, T), (668, 54, O), (710, 54, V), (456, 106, A), (498, 106, O), (668, 106, T), (710, 106, R)))
    return ret(436, 40, 328, 138, "#1d4a7d", 8) + "".join(f'<path d="M{436 + i * 41} 12h41v26a20.500 14 0 0 1-41 0z" fill="{"#f4f6fa" if i % 2 else "#e8705a"}"/>' for i in range(8)) + rev + ret(546, 58, 108, 120, "#0b1526", 4) + gente(600, O, CLARA, "#8a8f98", esq=E, dir="M13-62L30-50", y=184) + gente(385, T, ESCURA, "#1a120c", mao='<rect x="6" y="-62" width="34" height="26" rx="2" fill="#f4f6fa"/><path d="M23-62v26" stroke="#8fa6c4" stroke-width="2"/>') + gente(820, A, MEDIA, esq=EF) + mala(866, R) + gente(190, V, CLARA) + mala(1020, T) + gente(1070, R, ESCURA, "#1a120c")


# nome: desenho
CENAS = {
    "cockpit": cabine_piloto, "praia": praia, "checkin": checkin,
    "assentos": aviao_corte, "amanhecer": pista_amanhecer, "radar": radar,
    "bagagens": bagagens, "saguao": saguao, "onibus": onibus,
    "raiox-perigo": lambda: raiox(True), "raiox": lambda: raiox(False), "informacoes": informacoes,
    "venda": lambda: loja("COMPRA-SE MILHAS", "#2c5fa8", "#16365c", True), "dutyfree": lambda: loja("LOJA DE MILHAS", "#2c5fa8", "#16365c", False),
    "vip": vip, "cambio": lambda: cambio("CASA DE CÂMBIO", ["1 MIL", "10 MIL", "EM REAIS"], "#1d4a7d"),
    "moedas": lambda: cambio("CÂMBIO COM IOF", ["US$", "€ EURO", "+ IOF"], "#1d4a7d", moeda(500, 150, "$", 14, "#5fe592") + moeda(560, 150, "€", 14)),
    "balanca": lambda: cambio("BALANÇA DE CUSTO", ["COMPRA", "+ BÔNUS", "= CUSTO"], "#1d4a7d"), "bilheteria": lambda: cambio("BILHETERIA", ["CUSTO", "+ TAXAS", "= PREÇO"], "#1d4a7d"),
    "abastece": abastece, "hangar": hangar, "bolsa": bolsa, "cpfs": embarque_cpf,
    "comando": comando, "copiloto": copiloto, "banca": banca,
}


def cena(nome: str) -> str:
    """Desenho da cena."""
    return (f'<svg class="cena-topo" viewBox="0 0 1200 190" preserveAspectRatio="xMidYMax slice" aria-hidden="true">'
            f'<g stroke-linecap="round" stroke-linejoin="round">{CENAS[nome]()}</g></svg>')
